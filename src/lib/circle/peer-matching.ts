import { communityLabel } from './catalog.ts'
import type {
  Community,
  CommunityRecommendation,
  LearningPartnerRequest,
  PeerMatchRecommendation,
  PeerWorkerSummary,
} from '../../types/domain.ts'

const CRAFT_LABELS_MY: Record<string, string> = {
  crochet: 'ဇာထိုးပညာ',
  tatting: 'တက်တင်း ဇာထိုး',
  'needle felting': 'သိုးမွှေးအပ်ထိုး',
  'pipe cleaner crafts': 'ပိုက်သန့်စင်တံ လက်မှု',
  embroidery: 'ပန်းထိုးပညာ',
  'flower boutique': 'ပန်းစည်းပြုလုပ်ခြင်း',
}

function craftNameMy(slug: string): string {
  return CRAFT_LABELS_MY[slug.toLowerCase()] ?? slug
}

function normalizeSet(values: string[] | undefined): string[] {
  return Array.from(
    new Set((values ?? []).map((v) => v.trim().toLowerCase()).filter(Boolean))
  )
}

export function scorePeerMatches(
  currentWorker: PeerWorkerSummary,
  candidates: PeerWorkerSummary[],
  myJoinedSlugs: string[],
  requests: LearningPartnerRequest[] = [],
  language: 'my' | 'en' = 'my'
): PeerMatchRecommendation[] {
  const skill = (key: string) => CRAFT_LABELS_MY[key.toLowerCase()] ? key.replace(/\b\w/g, letter => letter.toUpperCase()) : key
  const myInterests = new Set(
    normalizeSet([...(currentWorker.craft_interests ?? []), currentWorker.skill_goal])
  )
  const myCommunities = new Set(normalizeSet(myJoinedSlugs))

  const blockedOrConnectedIds = new Set<string>()
  for (const req of requests) {
    const otherId = req.sender_id === currentWorker.id ? req.recipient_id : req.sender_id
    if (req.status === 'accepted' || req.status === 'pending') {
      blockedOrConnectedIds.add(otherId)
    } else if (req.status === 'declined' && req.sender_id === currentWorker.id) {
      // Respect recipient's decline
      blockedOrConnectedIds.add(otherId)
    }
  }

  const results: PeerMatchRecommendation[] = []

  for (const candidate of candidates) {
    if (candidate.id === currentWorker.id) continue
    if (!candidate.peer_matching_enabled) continue
    if (blockedOrConnectedIds.has(candidate.id)) continue

    const theirInterests = new Set(
      normalizeSet([...(candidate.craft_interests ?? []), candidate.skill_goal])
    )
    const theirSkills = new Set(normalizeSet(candidate.skills))
    const theirCommunities = new Set(normalizeSet(candidate.joined_community_slugs))

    const sharedInterests = [...myInterests].filter((i) => theirInterests.has(i))
    const sharedCommunities = [...myCommunities].filter((c) => theirCommunities.has(c))

    let score = 20
    const reasonsMy: string[] = []

    if (candidate.skill_goal.toLowerCase() === currentWorker.skill_goal.toLowerCase()) {
      score += 24
      reasonsMy.push((language === 'en' ? `You are both learning ${skill(candidate.skill_goal)}.` : `${craftNameMy(candidate.skill_goal)} ကျွမ်းကျင်မှုကို အတူတူ လေ့လာနေသူ ဖြစ်ပါသည်`))
    } else if (sharedInterests.length > 0) {
      score += Math.min(20, sharedInterests.length * 10)
      reasonsMy.push(
        (language === 'en' ? `You share an interest in ${sharedInterests.map(skill).join(' and ')}.` : `${sharedInterests.map(craftNameMy).join(' နှင့် ')} စိတ်ဝင်စားမှု တူညီပါသည်`)
      )
    }

    if (!currentWorker.is_work_ready && candidate.is_work_ready && theirSkills.has(currentWorker.skill_goal.toLowerCase())) {
      score += 18
      reasonsMy.push((language === 'en' ? `This worker is work-ready in ${skill(currentWorker.skill_goal)} and can share practical advice.` : `${craftNameMy(currentWorker.skill_goal)} Work-Ready ရရှိပြီးဖြစ်၍ အတွေ့အကြုံ မျှဝေပေးနိုင်ပါသည်`))
    } else if (currentWorker.is_work_ready && candidate.is_work_ready) {
      score += 10
      reasonsMy.push((language === 'en' ? 'You can exchange tips about paid orders as work-ready peers.' : 'Work-Ready လုပ်သားအချင်းချင်း အော်ဒါအတွေ့အကြုံ ဖလှယ်နိုင်ပါသည်'))
    }

    if (Math.abs(candidate.daily_minutes - currentWorker.daily_minutes) <= 20) {
      score += 12
      reasonsMy.push((language === 'en' ? `You have similar availability (${candidate.daily_minutes} min/day).` : `တစ်နေ့ အားလပ်ချိန် (${candidate.daily_minutes} မိနစ်) ချင်း နီးစပ်ပါသည်`))
    }

    if (
      currentWorker.location &&
      candidate.location &&
      currentWorker.location.trim().toLowerCase() === candidate.location.trim().toLowerCase()
    ) {
      score += 12
      reasonsMy.push((language === 'en' ? `You both live in ${candidate.location}.` : `${candidate.location} ဒေသတစ်ခုတည်းမှ လုပ်သားဖြစ်ပါသည်`))
    } else if (candidate.work_mode === currentWorker.work_mode) {
      score += 6
    }

    if (sharedCommunities.length > 0) {
      score += Math.min(12, sharedCommunities.length * 4)
    }

    if (reasonsMy.length === 0) {
      reasonsMy.push((language === 'en' ? 'You can help each other balance learning and family time.' : 'လက်မှုသင်ယူမှုနှင့် မိသားစုအချိန် ဟန်ချက်ညီအောင် အတူအားပေးနိုင်မည့် လုပ်သားဖြစ်ပါသည်'))
    }

    const focusCraft = sharedInterests[0] ?? candidate.skill_goal
    const icebreakerMy = (language === 'en' ? `Hi ${candidate.name}! Would you like to practise ${skill(focusCraft)} together?` : `မင်္ဂလာပါ ${candidate.name} ရေ! ${craftNameMy(focusCraft)} နဲ့ ပတ်သက်ပြီး အတူတူ လေ့လာဖို့ လေ့လာဖော်အဖြစ် ချိတ်ဆက်ချင်ပါတယ်ရှင်။`)

    results.push({
      worker: candidate,
      score: Math.min(99, Math.max(35, score)),
      sharedInterests,
      sharedCommunities,
      reasonsMy: reasonsMy.slice(0, 3),
      icebreakerMy,
      aiSource: 'deterministic',
    })
  }

  return results.sort((a, b) => b.score - a.score)
}

export function scoreCommunitySuggestions(
  currentWorker: Pick<PeerWorkerSummary, 'skill_goal' | 'craft_interests' | 'is_work_ready'>,
  communities: Community[],
  joinedCommunityIds: Set<string>,
  language: 'my' | 'en' = 'my'
): CommunityRecommendation[] {
  const interests = new Set(
    normalizeSet([...(currentWorker.craft_interests ?? []), currentWorker.skill_goal])
  )

  const recs: CommunityRecommendation[] = []

  for (const community of communities) {
    if (joinedCommunityIds.has(community.id)) continue

    let score = 30
    let reasonMy = (language === 'en' ? 'Exchange practical advice with other workers.' : 'လုပ်သားအချင်းချင်း အတွေ့အကြုံဖလှယ်ရန် သင့်တော်သော အသိုင်းအဝိုင်းဖြစ်ပါသည်')

    if (community.skill_slug && community.skill_slug.toLowerCase() === currentWorker.skill_goal.toLowerCase()) {
      score = 96
      reasonMy = (language === 'en' ? `This community matches your learning goal of ${communityLabel(community, language)}.` : `သင်၏ အဓိကပန်းတိုင် (${communityLabel(community, language)}) နှင့် တိုက်ရိုက်ကိုက်ညီသော အသိုင်းအဝိုင်းဖြစ်ပါသည်`)
    } else if (community.skill_slug && interests.has(community.skill_slug.toLowerCase())) {
      score = 88
      reasonMy = (language === 'en' ? `Get tips on ${communityLabel(community, language)}, one of your interests.` : `သင်စိတ်ဝင်စားသော ${communityLabel(community, language)} လက်မှုအတွက် အကြံပြုချက်များ ရယူနိုင်ပါသည်`)
    } else if (community.slug === 'first-opportunity') {
      score = currentWorker.is_work_ready ? 84 : 72
      reasonMy = (language === 'en' ? 'Learn about applying for your first job and setting prices.' : 'ပထမဆုံး အလုပ်လျှောက်ထားနည်းနှင့် ဈေးနှုန်းအတွေ့အကြုံများ လေ့လာနိုင်ပါသည်')
    } else if (community.slug === 'caregiving-balance') {
      score = 80
      reasonMy = (language === 'en' ? 'Share ways to balance family responsibilities and learning.' : 'မိသားစုတာဝန်နှင့် သင်ယူချိန် ဟန်ချက်ညီအောင် ညှိယူနည်းများ မျှဝေပေးနေပါသည်')
    } else if (community.slug === 'general-lounge') {
      score = 74
      reasonMy = (language === 'en' ? 'Meet other workers and encourage one another.' : 'အခြားလုပ်သားများနှင့် နှုတ်ဆက်ရင်းနှီးပြီး အားပေးစကားများ ဖလှယ်နိုင်ပါသည်')
    }

    recs.push({
      community,
      score,
      reasonMy,
      aiSource: 'deterministic',
    })
  }

  return recs.sort((a, b) => b.score - a.score)
}
