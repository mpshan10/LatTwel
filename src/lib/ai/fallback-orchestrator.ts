import type {
  AssistantAppliedMutation,
  AssistantConfirmAction,
  AssistantContextHint,
  AssistantTurnResponse,
  GuidanceCitation,
} from '../../types/assistant.ts'
import type {
  Application,
  CirclePost,
  Community,
  HouseholdItem,
  LearningModule,
  LearningPartnerRequest,
  Opportunity,
  PeerWorkerSummary,
  Profile,
  WorkerModuleProgress,
} from '../../types/domain.ts'
import { DEFAULT_COMMUNITIES } from '../circle/catalog.ts'
import { buildReadinessBridge, evaluateOpportunityFit } from '../domain/matching.ts'
import { buildFallbackDailyPlan } from '../domain/schedule.ts'
import { detectResponseLanguage, type ResponseLanguage } from './language.ts'
import { getGuidanceById, retrieveVerifiedGuidance } from './retriever.ts'
import { detectSafetyAlerts } from './safety.ts'
import { isAlarmRequest, parseClockTime, parseRelativeSeconds } from './time-parser.ts'
import {
  executeAiTool,
  resolveSkillSlug,
  type AssistantDataContext,
} from './tools.ts'

export interface OrchestratorInput {
  text: string
  worker: Profile
  householdItems: HouseholdItem[]
  modules: LearningModule[]
  progress: WorkerModuleProgress[]
  opportunities: Opportunity[]
  applications: Application[]
  communities?: Community[]
  joinedCommunityIds?: string[]
  peers?: PeerWorkerSummary[]
  partnerRequests?: LearningPartnerRequest[]
  circlePosts?: CirclePost[]
  dataCtx?: AssistantDataContext
  contextHint?: AssistantContextHint
  transcript?: string
  preferredLanguage?: ResponseLanguage
  forcedLanguage?: ResponseLanguage
}

function dedupeCitations(citations: GuidanceCitation[]): GuidanceCitation[] {
  const seen = new Set<string>()
  return citations.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

export function runDeterministicAssistant(
  input: OrchestratorInput
): AssistantTurnResponse {
  const query = input.text.trim()
  const lower = query.toLowerCase()
  const detected = detectResponseLanguage(query, {
    preferredLanguage: input.preferredLanguage,
  })
  const lang: ResponseLanguage = input.forcedLanguage ?? detected.responseLang
  const isEnglishOnly = lang === 'en'

  const dataCtx: AssistantDataContext = input.dataCtx ?? {
    worker: input.worker,
    modules: input.modules,
    progress: input.progress,
    opportunities: input.opportunities,
    applications: input.applications,
    householdItems: input.householdItems,
    communities:
      input.communities && input.communities.length > 0
        ? input.communities
        : DEFAULT_COMMUNITIES,
    joinedCommunityIds: input.joinedCommunityIds ?? [],
    peers: input.peers ?? [],
    partnerRequests: input.partnerRequests ?? [],
    circlePosts: input.circlePosts ?? [],
  }

  const safetyAlerts = detectSafetyAlerts(query)
  const rag = retrieveVerifiedGuidance(query, 3)

  const citations: GuidanceCitation[] = [...rag.matches]
  for (const alert of safetyAlerts) {
    if (alert.citationId) {
      const doc = getGuidanceById(alert.citationId)
      if (doc) citations.unshift(doc)
    }
  }

  const appliedMutations: AssistantAppliedMutation[] = []
  const confirmActions: AssistantConfirmAction[] = []
  let updatedDailyPlan = undefined

  const replyParts: string[] = []

  // 1. Priority safety or out-of-corpus legal handling
  if (safetyAlerts.some((a) => a.type === 'crisis')) {
    replyParts.push(
      isEnglishOnly
        ? 'Your safety comes first. Please move to a safe space and use the emergency contacts pinned above. You can also turn on Private Safety Mode so this conversation is not saved on your device.'
        : 'သင့်ဘေးကင်းလုံခြုံမှုသည် အရေးကြီးဆုံးဖြစ်ပါသည်။ အပေါ်တွင်ပြထားသော အရေးပေါ်အကူအညီလိုင်းများထံ ဆက်သွယ်နိုင်ပြီး ကိုယ်ရေးလုံခြုံမှုမုဒ် (Private Safety Mode) ကို ဖွင့်ထားနိုင်ပါသည်။'
    )
  }

  if (safetyAlerts.some((a) => a.type === 'scam')) {
    replyParts.push(
      isEnglishOnly
        ? 'Warning: Never share OTP codes, mobile wallet PINs, or pay any upfront deposit for a job. Stay inside LatTwel for all work and payouts.'
        : 'သတိပြုပါ — OTP ကုဒ်၊ KBZPay/WavePay PIN သို့မဟုတ် ကြိုတင်စပေါ်ငွေ လုံးဝမပေးပါနှင့်။ LatTwel ပလက်ဖောင်းအတွင်း၌သာ လုပ်ငန်းဆက်သွယ်ပါ။'
    )
  }

  if (rag.outOfCorpusLegal) {
    replyParts.push(
      isEnglishOnly
        ? 'I do not have a verified source covering that exact legal, tax, or visa question yet, so I will not guess or invent legal citations. Below is our closest verified platform guidance (informational only, not formal legal advice).'
        : 'ထိုဥပဒေ သို့မဟုတ် အခွန်/ဗီဇာဆိုင်ရာ အသေးစိတ်မေးခွန်းအတွက် အတည်ပြုပြီးသား ကိုးကားစာတမ်း မရှိသေးပါသဖြင့် ခန့်မှန်းဖြေကြားမည်မဟုတ်ပါ။ အောက်တွင် အနီးစပ်ဆုံး အတည်ပြုလမ်းညွှန်ချက်ကို ဖော်ပြပေးထားပါသည် (တရားဝင် ဥပဒေအကြံဉာဏ် မဟုတ်ပါ)။'
    )
  }

  // 2. Household emergency / busy / meal / grocery / chore intents
  const isEmergencyOrBusy =
    /\b(sick|fever|ill|tired|overwhelmed|busy|reschedule|move today|cannot practice|can't practice|nay\s*ma\s*kaung|phyar|alote\s*shote|ma\s*ar|ma\s*arr|pin\s*pan|shway|shwae)\b|နေမကောင်း|ဖျား|အလုပ်ရှုပ်|မအား|ပင်ပန်း|ရွှေ့/i.test(
      lower
    )
  const wantsMealOrGrocery =
    /\b(dinner|lunch|meal|cook|food|grocery|groceries|shopping|market|nyar\s*sar|nyasar|nyarsar|nay\s*lae\s*sar|chet|hinn|zay\s*wal|zay\s*wai)\b|ညစာ|နေ့လယ်စာ|ချက်|ဟင်း|ဈေးဝယ်/i.test(
      lower
    )
  const wantsAlarm = isAlarmRequest(query)
  const relAlarmSecs = wantsAlarm ? parseRelativeSeconds(query) : null
  const parsedAlarm = wantsAlarm && relAlarmSecs === null ? parseClockTime(query) : null
  const wantsHousehold =
    wantsMealOrGrocery ||
    wantsAlarm ||
    /\b(chore|clean|laundry|household|task|routine|family|kid|child|eain\s*hmu|kalay|khalay)\b|အိမ်မှု|သန့်ရှင်း|ကလေး|မိသားစု/i.test(
      lower
    )

  if (wantsMealOrGrocery) {
    const normalizedQuery = query.replace(/[၀-၉]/g, (c) =>
      String('၀၁၂၃၄၅၆၇၈၉'.indexOf(c))
    )
    const budgetMatch = normalizedQuery.match(/(\d{3,6})\s*(mmk|ks|kyat|kyats|ကျပ်)/i)
    const budgetLabel = budgetMatch
      ? `${Number(budgetMatch[1]).toLocaleString()} MMK`
      : isEnglishOnly
        ? '5,000 MMK'
        : '၅,၀၀၀ MMK'
    const isDaily = /daily|every\s*day|nay\s*tine|nay\s*sin|နေ့စဉ်|နေ့တိုင်း/i.test(lower)
    const noteBase = isEnglishOnly
      ? 'Suggested by LatTwel Intelligence'
      : 'LatTwel Intelligence မှ အကြံပြုထားသည်'
    const itemsToAdd = [
      {
        title: isEnglishOnly
          ? `Budget family meal (${budgetLabel}): Egg & tomato stir-fry + greens soup`
          : `မိသားစုညစာ (${budgetLabel} ဘတ်ဂျက်) — ကြက်ဥခရမ်းချဉ်သီးချက်နှင့် ဟင်းရွက်ဟင်းရည်`,
        category: 'meal' as const,
        time_window: '17:30',
        estimated_minutes: 30,
        notes: isDaily ? `[daily] ${noteBase}` : noteBase,
      },
      {
        title: isEnglishOnly
          ? `Market list (${budgetLabel}): Eggs, tomatoes, cabbage, garlic`
          : `ဈေးဝယ်စာရင်း (${budgetLabel} အတွင်း) — ကြက်ဥ၊ ခရမ်းချဉ်သီး၊ ဂေါ်ဖီထုပ်၊ ကြက်သွန်ဖြူ`,
        category: 'grocery' as const,
        time_window: '16:30',
        estimated_minutes: 20,
        notes: '',
      },
    ]
    appliedMutations.push({
      type: 'add_household_items',
      items: itemsToAdd,
    })
    replyParts.push(
      isEnglishOnly
        ? `I planned a quick 30-minute meal within ${budgetLabel} and added the itemized market list to your Household Routine.`
        : `${budgetLabel} ဘတ်ဂျက်အတွင်း လွယ်ကူမြန်ဆန်သော ညစာအစီအစဉ်နှင့် ဈေးဝယ်စာရင်းကို သင့်အိမ်မှုလုပ်ငန်းစဉ်ထဲသို့ ထည့်သွင်းပေးပြီးပါပြီ။`
    )
  } else if (wantsHousehold && !isEmergencyOrBusy) {
    const isDaily = /daily|every\s*day|နေ့စဉ်|နေ့တိုင်း/i.test(lower)
    const timeWin =
      relAlarmSecs !== null
        ? `in ${relAlarmSecs}s`
        : parsedAlarm?.label ?? '09:30'
    appliedMutations.push({
      type: 'add_household_items',
      items: [
        {
          title: query.slice(0, 120),
          category: 'chore',
          time_window: timeWin,
          estimated_minutes: 25,
          notes: isDaily ? '[daily]' : '',
        },
      ],
    })
    replyParts.push(
      relAlarmSecs !== null
        ? isEnglishOnly
          ? `Alarm set for ${relAlarmSecs} seconds from now. I will speak aloud automatically!`
          : `${relAlarmSecs} စက္ကန့်ကြာလျှင် အလိုအလျောက် အသံဖြင့် သတိပေးပါမည်။`
        : parsedAlarm
          ? isEnglishOnly
            ? `Alarm set for ${parsedAlarm.label}. I will speak aloud and remind you automatically at ${parsedAlarm.label}.`
            : `${parsedAlarm.label} အတွက် အသံနှိုးစက် မှတ်သားပြီးပါပြီ။ အချိန်ရောက်လျှင် အလိုအလျောက် အသံဖြင့် သတိပေးပါမည်။`
          : isEnglishOnly
            ? `Added that ${isDaily ? 'daily recurring ' : ''}task to your Household Routine and kept your learning slots clear.`
            : `ထို${isDaily ? 'နေ့စဉ် ' : ''}အိမ်မှုတာဝန်ကို သင့်အိမ်မှုလုပ်ငန်းစဉ်ထဲသို့ မှတ်သားပေးပြီးပါပြီ။`
    )
  }

  // 3. Mode 3: Family/Communication/Community/Peer, Skill Learning Partner, Specific Opportunity Roadmap, Which Skills to Learn
  const wantsCommunityOrPeer =
    /\b(communit(?:y|ies)|talk\s*to\s*someone|someone\s*to\s*talk|chat\s*with|advice\s*for\s*a?\s*happy\s*family|happy\s*family|difficulty\s*dealing\s*with\s*(?:my\s*)?(?:child|children|kids)|housewife|housewives|homemaker|lonely|alone|peer\s*match|other\s*mothers|other\s*workers)\b|စကားပြော|အကြံဉာဏ်|အိမ်ရှင်မ|ပျော်ရွှင်|အဖော်|အသိုင်းအဝိုင်း|sakarr\s*pyaw|eain\s*shin\s*ma|mitharsu|mi\s*thar\s*su|aphaw/i.test(
      lower
    )

  const mentionsExplicitSkill = resolveSkillSlug(query)
  const wantsLearningPartner =
    Boolean(mentionsExplicitSkill) &&
    /\b(learning\s*partner|coach|mentor|guide\s*me|teach\s*me|how\s*to\s*(?:do|make|stitch|practice)|step\s*by\s*step|next\s*module)\b|လေ့ကျင့်|သင်ပေး|အဖော်|လမ်းညွှန်|thin\s*pay|pyaw\s*pya/i.test(
      lower
    ) &&
    !/\b(opportunity|opportunities|job|jobs|get\s*the|unlock|acquire)\b|အလုပ်|အခွင့်အလမ်း/i.test(
      lower
    )

  const matchedSpecificOpp = dataCtx.opportunities
    .filter((o) => o.status === 'open')
    .find((o) => {
      const titleTokens = o.title
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 4 && !['with', 'from', 'that', 'this'].includes(t))
      const hits = titleTokens.filter((t) => lower.includes(t)).length
      return hits >= 2 || (o.title.length >= 6 && lower.includes(o.title.toLowerCase()))
    })

  const wantsSpecificOppRoadmap =
    Boolean(matchedSpecificOpp) &&
    /\b(how|learn|skill|skills|unlock|acquire|qualify|get\s*the|roadmap|module)\b|ဘယ်လို|သင်ခန်းစာ|ကျွမ်းကျင်မှု|bhalo|thin/i.test(
      lower
    )

  const wantsWhichSkills =
    /\b(which\s*skills?|what\s*skills?|skills?\s*to\s*learn|recommend\s*a?\s*skill|learn\s*which)\b|ဘယ်ကျွမ်းကျင်မှု|ဘာသင်|ဘာ\s*skill|bhar\s*skill|skill\s*tway/i.test(
      lower
    )

  if (wantsCommunityOrPeer) {
    const rec = executeAiTool(
      'recommend_communities_and_peers',
      {
        topic: query,
        skill: mentionsExplicitSkill ?? undefined,
        needsEmotionalOrFamilySupport: true,
      },
      dataCtx,
      lang
    ) as {
      communities: Array<{
        id: string
        slug: string
        nameEn: string
        nameMy: string
        reason: string
      }>
      peers: Array<{
        id: string
        name: string
        sharedTopic: string
        icebreaker: string
        reason: string
      }>
      relatedPosts: Array<{ title: string }>
    }

    const topComm = rec.communities[0]
    const topPeer = rec.peers[0]

    if (topComm) {
      confirmActions.push({
        type: 'open_community',
        communityId: topComm.id,
        slug: topComm.slug,
        nameEn: topComm.nameEn,
        nameMy: topComm.nameMy,
        reason: topComm.reason,
      })
    }
    if (topPeer) {
      confirmActions.push({
        type: 'connect_peer',
        workerId: topPeer.id,
        workerName: topPeer.name,
        sharedTopic: topPeer.sharedTopic,
        icebreaker: topPeer.icebreaker,
        reason: topPeer.reason,
      })
    }

    if (isEnglishOnly) {
      const parts = [
        'You do not have to carry family and caregiving stress alone—talking with other Workers who balance home and children can really help.',
      ]
      if (topComm) {
        parts.push(`Recommended Community: "${topComm.nameEn}" — ${topComm.reason}`)
      }
      if (topPeer) {
        parts.push(`Someone to talk to: ${topPeer.name} — ${topPeer.reason}`)
      }
      if (rec.relatedPosts[0]) {
        parts.push(`Related Circle discussion: "${rec.relatedPosts[0].title}"`)
      }
      replyParts.push(parts.join('\n\n'))
    } else {
      const parts = [
        'ကလေးများနှင့် မိသားစုတာဝန်များကြား စိတ်ဖိစီးမှုများကို တစ်ဦးတည်း ခံစားနေစရာမလိုပါဘူးရှင်။ အတွေ့အကြုံတူ လုပ်သားအချင်းချင်း စကားပြောဖလှယ်နိုင်ပါတယ်။',
      ]
      if (topComm) {
        parts.push(`အကြံပြု Community — "${topComm.nameMy}" (${topComm.reason})`)
      }
      if (topPeer) {
        parts.push(`စကားပြောဆွေးနွေးနိုင်သူ — ${topPeer.name} (${topPeer.reason})`)
      }
      if (rec.relatedPosts[0]) {
        parts.push(`ဆက်စပ်ဆွေးနွေးချက် — "${rec.relatedPosts[0].title}"`)
      }
      replyParts.push(parts.join('\n\n'))
    }
  } else if (wantsLearningPartner && mentionsExplicitSkill) {
    const guide = executeAiTool(
      'get_skill_learning_partner_guide',
      { skill: mentionsExplicitSkill },
      dataCtx,
      lang
    ) as {
      found: boolean
      skillLabelEn?: string
      skillLabelMy?: string
      completedCount?: number
      totalModules?: number
      activeModule?: {
        id: string
        skill: string
        title: string
        durationMinutes: number
        materials: string[]
        steps: string[]
        assessment: { photoGuidance: string; criteria: string[] }
        latestAssessmentStatus: string | null
        latestFeedback: string | null
      }
    }

    if (guide.found && guide.activeModule) {
      const mod = guide.activeModule
      confirmActions.push({
        type: 'open_learning_module',
        moduleId: mod.id,
        title: mod.title,
        skill: mod.skill,
      })

      const stepPreview = mod.steps.slice(0, 2).join(' | ')
      const materialsPreview = mod.materials.slice(0, 4).join(', ')
      const feedbackNote =
        mod.latestAssessmentStatus === 'revision' && mod.latestFeedback
          ? isEnglishOnly
            ? `Reviewer feedback to fix first: "${mod.latestFeedback}"`
            : `ပြန်လည်ပြင်ဆင်ရန် မှတ်ချက် — "${mod.latestFeedback}"`
          : ''

      if (isEnglishOnly) {
        replyParts.push(
          [
            `I will be your ${guide.skillLabelEn} Learning Partner! You have completed ${guide.completedCount}/${guide.totalModules} modules.`,
            `Active Module: "${mod.title}" (${mod.durationMinutes} min).`,
            materialsPreview ? `Materials needed: ${materialsPreview}.` : '',
            stepPreview ? `First steps: ${stepPreview}.` : '',
            `Practice Sample tip: ${mod.assessment.photoGuidance}`,
            feedbackNote,
          ]
            .filter(Boolean)
            .join('\n\n')
        )
      } else {
        replyParts.push(
          [
            `${guide.skillLabelMy} အတွက် သင့် Learning Partner အဖြစ် အတူလေ့ကျင့်ပေးပါမယ်ရှင်။ လက်ရှိ ${guide.completedCount}/${guide.totalModules} ခု ပြီးမြောက်ထားပါတယ်။`,
            `ဆက်လက်လေ့လာရန် သင်ခန်းစာ — "${mod.title}" (${mod.durationMinutes} မိနစ်)။`,
            materialsPreview ? `လိုအပ်သောပစ္စည်းများ — ${materialsPreview}။` : '',
            stepPreview ? `စတင်လုပ်ဆောင်ရန် — ${stepPreview}။` : '',
            `ဓာတ်ပုံတင်ရန် အကြံပြုချက် — ${mod.assessment.photoGuidance}`,
            feedbackNote,
          ]
            .filter(Boolean)
            .join('\n\n')
        )
      }
    }
  } else if (wantsSpecificOppRoadmap && matchedSpecificOpp) {
    const roadmapRes = executeAiTool(
      'get_opportunity_learning_roadmap',
      { opportunityId: matchedSpecificOpp.id },
      dataCtx,
      lang
    ) as {
      found: boolean
      opportunity?: {
        id: string
        title: string
        payAmountMmk: number
        dailyMinutesNeeded: number
        skillRequired: string
      }
      eligible?: boolean
      roadmap?: {
        neededSkill: string
        estimatedDays: number
        extraDailyMinutesNeeded: number
        summary: string
        missingModules: Array<{
          id: string
          orderIndex: number
          title: string
          durationMinutes: number
          materials: string[]
        }>
      }
    }

    if (roadmapRes.found && roadmapRes.opportunity && roadmapRes.roadmap) {
      const opp = roadmapRes.opportunity
      const rm = roadmapRes.roadmap
      const firstMod = rm.missingModules[0]
      if (firstMod) {
        confirmActions.push({
          type: 'open_learning_module',
          moduleId: firstMod.id,
          title: firstMod.title,
          skill: opp.skillRequired,
        })
      }
      if (rm.extraDailyMinutesNeeded > 0) {
        confirmActions.push({
          type: 'open_onboarding',
          reason: rm.summary,
        })
      }

      const modList = rm.missingModules
        .map((m, idx) => `${idx + 1}. ${m.title} (${m.durationMinutes} min)`)
        .join('\n')

      if (isEnglishOnly) {
        replyParts.push(
          [
            `To acquire "${opp.title}" (${opp.payAmountMmk.toLocaleString()} MMK, ${opp.dailyMinutesNeeded} min/day), you need Work-Ready status in ${opp.skillRequired}.`,
            rm.missingModules.length > 0
              ? `Your ${rm.missingModules.length}-step Learning Path (~${rm.estimatedDays} day(s) at ${input.worker.daily_minutes} min/day):\n${modList}`
              : 'You have completed all required Learning Modules for this skill!',
            rm.extraDailyMinutesNeeded > 0
              ? `Also increase your daily availability by ${rm.extraDailyMinutesNeeded} min/day in Onboarding.`
              : '',
          ]
            .filter(Boolean)
            .join('\n\n')
        )
      } else {
        replyParts.push(
          [
            `"${opp.title}" (${opp.payAmountMmk.toLocaleString()} MMK · တစ်နေ့ ${opp.dailyMinutesNeeded} မိနစ်) ကို ရယူနိုင်ရန် ${opp.skillRequired} ကျွမ်းကျင်မှု Work-Ready ဖြစ်ရန် လိုအပ်ပါသည်။`,
            rm.missingModules.length > 0
              ? `သင်ယူရမည့် အဆင့် ${rm.missingModules.length} ဆင့် (ခန့်မှန်း ${rm.estimatedDays} ရက်):\n${modList}`
              : 'ဤကျွမ်းကျင်မှုအတွက် သင်ခန်းစာအားလုံး ပြီးမြောက်ပြီးပါပြီ။',
            rm.extraDailyMinutesNeeded > 0
              ? `တစ်နေ့အားလပ်ချိန်ကို နောက်ထပ် ${rm.extraDailyMinutesNeeded} မိနစ် တိုးမြှင့်သတ်မှတ်ပါ။`
              : '',
          ]
            .filter(Boolean)
            .join('\n\n')
        )
      }
    }
  } else if (wantsWhichSkills) {
    const skillsRes = executeAiTool(
      'list_skills_and_learning_paths',
      {},
      dataCtx,
      lang
    ) as {
      skills: Array<{
        slug: string
        labelEn: string
        labelMy: string
        hasLearningPath: boolean
        totalModules: number
        remainingModules: number
        estimatedDays: number
        openOpportunitiesCount: number
        maxPayMmk: number
        firstRemainingModule: {
          id: string
          title: string
          durationMinutes: number
          skill: string
        } | null
      }>
    }

    const withPaths = skillsRes.skills.filter((s) => s.hasLearningPath)
    const topPick = withPaths.find((s) => s.firstRemainingModule) ?? withPaths[0]
    if (topPick?.firstRemainingModule) {
      confirmActions.push({
        type: 'open_learning_module',
        moduleId: topPick.firstRemainingModule.id,
        title: topPick.firstRemainingModule.title,
        skill: topPick.firstRemainingModule.skill,
      })
    }

    if (isEnglishOnly) {
      const lines = withPaths.slice(0, 6).map((s) => {
        const payInfo =
          s.openOpportunitiesCount > 0
            ? `${s.openOpportunitiesCount} open Opportunity(s) up to ${s.maxPayMmk.toLocaleString()} MMK`
            : 'Learning Path ready'
        return `- ${s.labelEn}: ${s.totalModules} modules (~${s.estimatedDays} day(s) left) — ${payInfo}`
      })
      replyParts.push(
        `Here are the craft skills you can learn on LatTwel:\n${lines.join('\n')}\n\nTell me any skill name if you want me to be your Learning Partner!`
      )
    } else {
      const lines = withPaths.slice(0, 6).map((s) => {
        const payInfo =
          s.openOpportunitiesCount > 0
            ? `ဖွင့်ထားသောအလုပ် ${s.openOpportunitiesCount} ခု (အများဆုံး ${s.maxPayMmk.toLocaleString()} MMK)`
            : 'သင်ယူမှုလမ်းကြောင်း အသင့်ရှိ'
        return `- ${s.labelMy} (${s.labelEn}): သင်ခန်းစာ ${s.totalModules} ခု (${payInfo})`
      })
      replyParts.push(
        `LatTwel တွင် သင်ယူနိုင်သော လက်မှုကျွမ်းကျင်မှုများမှာ:\n${lines.join('\n')}\n\nမည်သည့်ကျွမ်းကျင်မှုကို အတူလေ့ကျင့်ချင်သလဲ ပြောပြနိုင်ပါတယ်ရှင်။`
      )
    }
  }

  // 4. Adaptive Learning Schedule / Reschedule / Readiness Bridge
  const completedIds = new Set(
    input.progress
      .filter((p) => p.worker_id === input.worker.id && p.completed)
      .map((p) => p.module_id)
  )

  const targetOpp = input.contextHint?.opportunityId
    ? input.opportunities.find((o) => o.id === input.contextHint?.opportunityId)
    : undefined

  const wantsSchedule =
    !wantsCommunityOrPeer &&
    !wantsLearningPartner &&
    !wantsSpecificOppRoadmap &&
    !wantsWhichSkills &&
    (isEmergencyOrBusy ||
      input.contextHint?.focusTopic === 'schedule' ||
      /\b(schedule|daily plan|reschedule|learn|study|module|readiness|unlock|thinkhansar|thang\s*khan\s*sar|thin\s*khan\s*sar|a\s*chain|achain|pyan\s*nyi|nyi\s*pay)\b|နေ့စဉ်အစီအစဉ်|သင်ခန်းစာ|အချိန်ဇယား|ညှိ/i.test(
        lower
      ))

  if (wantsSchedule) {
    const targetSkill = targetOpp?.skill_required || input.worker.skill_goal || 'crochet'
    const remainingModules = input.modules
      .filter((m) => m.skill.toLowerCase() === targetSkill.toLowerCase() && !completedIds.has(m.id))
      .sort((a, b) => a.order_index - b.order_index)

    const nextPlan = buildFallbackDailyPlan({
      dailyMinutes: input.worker.daily_minutes,
      busyHours: input.worker.busy_hours,
      skillGoal: targetSkill,
      remainingModules,
      householdItems: input.householdItems,
      rescheduleReason: isEmergencyOrBusy
        ? isEnglishOnly
          ? 'Household priority today'
          : 'ယနေ့ မိသားစုအရေးပေါ်အခြေအနေ'
        : undefined,
      startDay: isEmergencyOrBusy ? 2 : 1,
      lang,
    })

    updatedDailyPlan = nextPlan
    appliedMutations.push({
      type: 'update_daily_plan',
      summary: nextPlan.summary,
      sessions: nextPlan.sessions,
    })

    if (remainingModules[0]) {
      confirmActions.push({
        type: 'open_learning_module',
        moduleId: remainingModules[0].id,
        title: remainingModules[0].title,
        skill: remainingModules[0].skill,
      })
    }

    replyParts.push(
      isEmergencyOrBusy
        ? isEnglishOnly
          ? 'I moved today’s learning session to tomorrow’s open window around your Household Routine so you can focus on your family.'
          : 'ယနေ့သင်ယူမှုအပိုင်းကို မနက်ဖြန်အားလပ်ချိန်သို့ ရွှေ့ပေးပြီး အိမ်မှုကိစ္စများနှင့် မထပ်အောင် ပြန်ညှိပေးထားပါသည်။'
        : isEnglishOnly
          ? `Updated your ${targetSkill} Daily Plan around your Household Routine (${nextPlan.sessions.length} sessions).`
          : `သင့်အိမ်မှုလုပ်ငန်းစဉ်နှင့် မထပ်စေဘဲ ${targetSkill} နေ့စဉ်အစီအစဉ် (${nextPlan.sessions.length} ပိုင်း) ကို အသစ်ညှိပေးပြီးပါပြီ။`
    )
  }

  // 4. Active assigned Application deadline check (chaining)
  const activeAssigned = input.applications.filter(
    (a) => a.worker_id === input.worker.id && a.status === 'assigned'
  )
  if ((isEmergencyOrBusy || input.contextHint?.page === 'assignments') && activeAssigned.length > 0) {
    const firstApp = activeAssigned[0]
    const opp = firstApp.opportunity
    replyParts.push(
      isEnglishOnly
        ? `Heads up: You have an active assignment${opp ? ` (${opp.title}, deadline ${opp.deadline_date})` : ''}. If today is heavy, pace smaller batches tomorrow or notify the Vendor early.`
        : `သတိပြုရန် — လက်ရှိတာဝန်ပေးခံထားရသော အလုပ်${opp ? ` (${opp.title} · နောက်ဆုံးရက် ${opp.deadline_date})` : ''} ရှိပါသည်။ ယနေ့အဆင်မပြေပါက မနက်ဖြန်သို့ ခွဲလုပ်ရန် သို့မဟုတ် လုပ်ငန်းရှင်ကို ကြိုတင်အကြောင်းကြားရန် အကြံပြုပါသည်။`
    )
  }

  // 5. Opportunity Matching & Readiness Bridge
  const wantsMatching =
    !wantsCommunityOrPeer &&
    !wantsLearningPartner &&
    !wantsSpecificOppRoadmap &&
    !wantsWhichSkills &&
    (input.contextHint?.page === 'opportunities' ||
      input.contextHint?.page === 'opportunity-detail' ||
      input.contextHint?.focusTopic === 'matching' ||
      /\b(opportunity|opportunities|job|jobs|work|match|apply|order|earn|alote|a\s*lote|lyauk|shauk)\b|အလုပ်|အခွင့်အလမ်း|ကိုက်ညီ|လျှောက်/i.test(
        lower
      ))

  if (wantsMatching) {
    const openOpps = input.opportunities.filter((o) => o.status === 'open')
    const candidate = targetOpp ?? openOpps
      .map((opp) => ({
        opp,
        fit: evaluateOpportunityFit(input.worker, opp, input.householdItems, lang),
      }))
      .sort((a, b) => b.fit.fitScore - a.fit.fitScore)[0]?.opp

    if (candidate) {
      const fit = evaluateOpportunityFit(input.worker, candidate, input.householdItems, lang)
      if (fit.match.eligible) {
        const alreadyApplied = input.applications.some(
          (a) => a.worker_id === input.worker.id && a.opportunity_id === candidate.id
        )
        if (!alreadyApplied) {
          confirmActions.push({
            type: 'confirm_apply_opportunity',
            opportunityId: candidate.id,
            title: candidate.title,
            payAmountMmk: candidate.pay_amount_mmk,
            deadlineDate: candidate.deadline_date,
            reason: fit.reasonsMy.join(' '),
          })
        }
        replyParts.push(
          isEnglishOnly
            ? `Good fit found: "${candidate.title}" (${candidate.pay_amount_mmk.toLocaleString()} MMK, ${candidate.daily_minutes_needed} min/day). Review the confirmation card below if you want to apply.`
            : `သင့်အတွက် ကိုက်ညီသောအလုပ် — "${candidate.title}" (${candidate.pay_amount_mmk.toLocaleString()} MMK · တစ်နေ့ ${candidate.daily_minutes_needed} မိနစ်)။ လျှောက်ထားလိုပါက အောက်ပါခလုတ်ဖြင့် အတည်ပြုနိုင်ပါသည်။`
        )
      } else {
        const bridge = buildReadinessBridge(
          input.worker,
          candidate,
          input.modules,
          input.progress,
          lang
        )
        if (bridge.missingModules[0]) {
          confirmActions.push({
            type: 'open_learning_module',
            moduleId: bridge.missingModules[0].id,
            title: bridge.missingModules[0].title,
            skill: bridge.missingModules[0].skill,
          })
        } else if (!fit.match.timeFit) {
          confirmActions.push({
            type: 'open_onboarding',
            reason: bridge.summaryMy,
          })
        }
        replyParts.push(
          isEnglishOnly
            ? `To unlock "${candidate.title}", complete ${bridge.missingModules.length} remaining ${bridge.neededSkill} module(s) (${bridge.totalMissingMinutes} min total, ~${bridge.estimatedDays} day(s)).`
            : `"${candidate.title}" ကို လျှောက်ထားနိုင်ရန် — ${bridge.summaryMy}`
        )
      }
    }
  }

  // 6. Craft Photo Coach fallback when photo/quality check requested offline
  if (
    /(\bphoto\b|\bcraft\b|\bstitch\b|\bdat\s*pone\b|\bdatpone\b|\blet\s*yar\b|ဓာတ်ပုံ|လက်ရာ|စစ်ဆေး)/i.test(lower) &&
    replyParts.length === 0
  ) {
    replyParts.push(
      isEnglishOnly
        ? 'Nice work! Before submitting your craft photo, check that lighting is bright, all yarn ends are woven in cleanly, edges sit flat, and every piece in the set is clearly visible.'
        : 'အရမ်းတော်ပါတယ်ရှင်။ လက်ရာဓာတ်ပုံမတင်မီ နေ့အလင်းရောင်ကောင်းကောင်းရသောနေရာတွင် ရိုက်ပါ၊ ချည်စများ သေသပ်စွာ ဖွက်ထားပြီး အနားသားများ ညီညာပြားချပ်နေကြောင်း စစ်ဆေးပါ။'
    )
  }

  // 7. Verified Guidance summary when relevant docs matched
  if (citations.length > 0 && !rag.outOfCorpusLegal && safetyAlerts.length === 0) {
    const top = citations[0]
    replyParts.push(
      isEnglishOnly
        ? `${top.summaryEn} (See verified source card below.)`
        : `${top.summaryMy} (အောက်ပါ အတည်ပြုကိုးကားချက်ကတ်တွင် အသေးစိတ်ကြည့်နိုင်ပါသည်။)`
    )
  }

  if (replyParts.length === 0) {
    const pendingCount = input.householdItems.filter((i) => !i.done).length
    const isGreeting =
      /^(hi+|hello+|hey+|good\s*(morning|afternoon|evening)|mingalaba|mingalarbar|mingalarpar|nay\s*kaung\s*lar|hi\s*par|hello\s*par|မင်္ဂလာပါ|ဟယ်လို)[!.,?\s]*$/i.test(
        query
      )
    if (isGreeting) {
      replyParts.push(
        isEnglishOnly
          ? `Hello ${input.worker.name}! I'm LatTwel Intelligence. You have ${pendingCount} pending Household Routine item(s) today—tell me if you want help planning dinner, adjusting your Daily Plan, checking verified rights, or finding matching Opportunities.`
          : `မင်္ဂလာပါ ${input.worker.name} ရှင်။ ယနေ့ အိမ်မှုလုပ်ငန်းစဉ် ${pendingCount} ခု ကျန်ရှိပါတယ်။ ညစာစီစဉ်ဖို့၊ သင်ယူမှုအစီအစဉ်ညှိဖို့၊ ဘေးကင်းရေးမေးဖို့ သို့မဟုတ် ကိုက်ညီတဲ့အလုပ်ရှာဖို့ ဘာကူညီပေးရမလဲရှင်။`
      )
    } else {
      replyParts.push(
        isEnglishOnly
          ? `I'm ready to help with your Household Routine (${pendingCount} pending), Daily Plan, verified worker rights, or matching Opportunities. Tell me what your day looks like!`
          : `သင့်အိမ်မှုလုပ်ငန်းစဉ် (${pendingCount} ခုကျန်ရှိ)၊ နေ့စဉ်သင်ယူမှုအစီအစဉ်၊ ဘေးကင်းရေးနှင့် အခွင့်အရေးလမ်းညွှန်များ သို့မဟုတ် ကိုက်ညီသောအလုပ်များအတွက် ကူညီပေးရန် အသင့်ရှိပါသည်။`
      )
    }
  }

  return {
    reply: replyParts.join('\n\n'),
    language: lang,
    transcript: input.transcript,
    safetyAlerts,
    citations: dedupeCitations(citations).slice(0, 3),
    outOfCorpusLegal: rag.outOfCorpusLegal,
    appliedMutations,
    confirmActions,
    updatedDailyPlan,
    source: 'fallback',
  }
}
