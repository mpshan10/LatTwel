import type {
  AssistantAppliedMutation,
  AssistantConfirmAction,
  AssistantContextHint,
  AssistantTurnResponse,
  GuidanceCitation,
} from '../../types/assistant.ts'
import type {
  Application,
  HouseholdItem,
  LearningModule,
  Opportunity,
  Profile,
  WorkerModuleProgress,
} from '../../types/domain.ts'
import { buildReadinessBridge, evaluateOpportunityFit } from '../domain/matching.ts'
import { buildFallbackDailyPlan } from '../domain/schedule.ts'
import { detectResponseLanguage, type ResponseLanguage } from './language.ts'
import { getGuidanceById, retrieveVerifiedGuidance } from './retriever.ts'
import { detectSafetyAlerts } from './safety.ts'
import { isAlarmRequest, parseClockTime, parseRelativeSeconds } from './time-parser.ts'

export interface OrchestratorInput {
  text: string
  worker: Profile
  householdItems: HouseholdItem[]
  modules: LearningModule[]
  progress: WorkerModuleProgress[]
  opportunities: Opportunity[]
  applications: Application[]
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

  // 3. Adaptive Learning Schedule / Reschedule / Readiness Bridge
  const completedIds = new Set(
    input.progress
      .filter((p) => p.worker_id === input.worker.id && p.completed)
      .map((p) => p.module_id)
  )

  const targetOpp = input.contextHint?.opportunityId
    ? input.opportunities.find((o) => o.id === input.contextHint?.opportunityId)
    : undefined

  const wantsSchedule =
    isEmergencyOrBusy ||
    input.contextHint?.focusTopic === 'schedule' ||
    /\b(schedule|daily plan|reschedule|learn|study|module|readiness|unlock|thinkhansar|thang\s*khan\s*sar|thin\s*khan\s*sar|a\s*chain|achain|pyan\s*nyi|nyi\s*pay)\b|နေ့စဉ်အစီအစဉ်|သင်ခန်းစာ|အချိန်ဇယား|ညှိ/i.test(
      lower
    )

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
    input.contextHint?.page === 'opportunities' ||
    input.contextHint?.page === 'opportunity-detail' ||
    input.contextHint?.focusTopic === 'matching' ||
    /\b(opportunity|opportunities|job|jobs|work|match|apply|order|earn|alote|a\s*lote|lyauk|shauk)\b|အလုပ်|အခွင့်အလမ်း|ကိုက်ညီ|လျှောက်/i.test(
      lower
    )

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
