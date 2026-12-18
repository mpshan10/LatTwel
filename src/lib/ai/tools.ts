import type { SupabaseClient } from '@supabase/supabase-js'
import craftCatalogData from '../data/craft-catalog.json' with { type: 'json' }
import craftAssessmentsData from '../data/craft-assessments.json' with { type: 'json' }
import { DEFAULT_COMMUNITIES } from '../circle/catalog.ts'
import { scoreCommunitySuggestions, scorePeerMatches } from '../circle/peer-matching.ts'
import { buildReadinessBridge, evaluateOpportunityFit } from '../domain/matching.ts'
import { retrieveVerifiedGuidance } from './retriever.ts'
import type { ResponseLanguage } from './language.ts'
import type {
  Application,
  CirclePost,
  Community,
  HouseholdItem,
  LearningModule,
  LearningPartnerRequest,
  Opportunity,
  PayoutTransaction,
  PeerWorkerSummary,
  Profile,
  WorkerModuleProgress,
} from '../../types/domain.ts'

interface CatalogModuleRich {
  id: string
  title: string
  summary: string
  durationMinutes: number
  difficulty: string
  skills: string[]
  materials: string[]
  steps: Array<[string, string]>
  checklist: string[]
  outcomes: string[]
  video?: { url: string; title: string; creator: string }
  about?: string[]
}

interface CatalogCategoryRich {
  key: string
  label: string
  modules: CatalogModuleRich[]
}

interface AssessmentCriteriaEntry {
  activity: string
  photoGuidance: string
  criteria: string[]
  requiredPhotos: number
}

const CATALOG_CATEGORIES = craftCatalogData as CatalogCategoryRich[]
const ASSESSMENT_CRITERIA_MAP = craftAssessmentsData as Record<
  string,
  AssessmentCriteriaEntry
>

const RICH_MODULE_BY_ID = new Map<
  string,
  { skill: string; skillLabel: string; mod: CatalogModuleRich }
>()
for (const cat of CATALOG_CATEGORIES) {
  for (const mod of cat.modules) {
    RICH_MODULE_BY_ID.set(mod.id, { skill: cat.key, skillLabel: cat.label, mod })
  }
}

const SKILL_MYANMAR_LABELS: Record<string, string> = {
  crochet: 'ဇာထိုးပညာ',
  tatting: 'တက်တင်း ဇာထိုး',
  'needle felting': 'သိုးမွှေးအပ်ထိုး',
  'pipe cleaner crafts': 'ပိုက်သန့်စင်တံ လက်မှု',
  embroidery: 'ပန်းထိုးပညာ',
  'flower boutique': 'ပန်းစည်းပြုလုပ်ခြင်း',
  beadwork: 'ပုတီးစေ့လက်မှု',
  'garment sewing': 'အထည်ချုပ်လုပ်ငန်း',
  'paper crafts': 'စက္ကူလက်မှု',
  knitting: 'သိုးမွှေးထိုးပညာ',
  'resin art': 'ရေစင်လက်မှု',
  'candle making': 'ဖယောင်းတိုင်ပြုလုပ်ခြင်း',
  'sequin embroidery': 'ဘော်ကြယ်ပန်းထိုး',
}

const SKILL_ALIASES: Array<[RegExp, string]> = [
  [/\b(?:crochet|zar\s*htoe|zahtoe|coaster)\b|ဇာထိုး/i, 'crochet'],
  [/\b(?:tatting|tat\s*lace)\b|တက်တင်း/i, 'tatting'],
  [/\b(?:needle\s*felting|felting|wool|thoe\s*mway)\b|သိုးမွှေးအပ်ထိုး/i, 'needle felting'],
  [/\b(?:pipe\s*cleaner)\b|ပိုက်သန့်စင်တံ/i, 'pipe cleaner crafts'],
  [/\b(?:embroidery|pan\s*htoe|panhtoe|floral\s*hoop)\b|ပန်းထိုး/i, 'embroidery'],
  [/\b(?:flower\s*boutique|bouquet|flower\s*arranging|pan\s*si|pann\s*si)\b|ပန်းစည်း/i, 'flower boutique'],
  [/\b(?:beadwork|bead)\b|ပုတီး/i, 'beadwork'],
  [/\b(?:garment\s*sewing|sewing)\b|အထည်ချုပ်/i, 'garment sewing'],
  [/\b(?:paper\s*craft)\b|စက္ကူ/i, 'paper crafts'],
  [/\b(?:knitting|knit)\b/i, 'knitting'],
  [/\b(?:resin)\b/i, 'resin art'],
  [/\b(?:candle)\b|ဖယောင်းတိုင်/i, 'candle making'],
  [/\b(?:sequin)\b|ဘော်ကြယ်/i, 'sequin embroidery'],
]

export function resolveSkillSlug(raw?: string | null): string | null {
  const clean = (raw ?? '').trim().toLowerCase()
  if (!clean) return null
  for (const cat of CATALOG_CATEGORIES) {
    if (cat.key.toLowerCase() === clean || cat.label.toLowerCase() === clean) {
      return cat.key
    }
  }
  for (const [pattern, slug] of SKILL_ALIASES) {
    if (pattern.test(clean)) return slug
  }
  for (const slug of Object.keys(SKILL_MYANMAR_LABELS)) {
    if (clean.includes(slug)) return slug
  }
  return clean
}

export interface CraftSkillRecord {
  slug: string
  label: string
  label_my: string
  is_active: boolean
}

export interface CraftProductRecord {
  id: string
  skill_slug: string
  title: string
  is_active: boolean
}

export interface LearningChecklistRecord {
  module_id: string
  checked: number[]
}

export interface LearningAssessmentRecord {
  id: string
  module_id: string
  status: 'pending' | 'approved' | 'revision'
  feedback: string | null
  submitted_at: string
}

export interface CraftCertificateRecord {
  skill: string
  earned_at: string
}

export interface JobReviewRecord {
  application_id: string
  vendor_name: string
  job_title: string
  rating: number
  recommended: boolean
  comment: string
}

export interface ImpactSummaryRecord {
  work_ready_workers?: number
  completed_opportunities?: number
  total_compensation_mmk?: number
}

export interface AssistantDataContext {
  worker: Profile
  craftSkills?: CraftSkillRecord[]
  craftProducts?: CraftProductRecord[]
  modules: LearningModule[]
  progress: WorkerModuleProgress[]
  checklists?: LearningChecklistRecord[]
  assessments?: LearningAssessmentRecord[]
  certificates?: CraftCertificateRecord[]
  opportunities: Opportunity[]
  applications: Application[]
  payouts?: PayoutTransaction[]
  reviews?: JobReviewRecord[]
  householdItems: HouseholdItem[]
  communities: Community[]
  joinedCommunityIds: string[]
  peers: PeerWorkerSummary[]
  partnerRequests: LearningPartnerRequest[]
  circlePosts: CirclePost[]
  directMessagePartnerIds?: string[]
  impact?: ImpactSummaryRecord | null
}

export interface ClientContextPayloadFallback {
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
}

/**
 * Loads full Worker, Learning, Marketplace, Household, Circle Community, Peer,
 * and Impact data from Supabase (when configured) or falls back cleanly to
 * the client payload + catalog defaults in Local Preview mode.
 */
export async function loadAssistantDataContext(
  supabase: SupabaseClient | null,
  payload: ClientContextPayloadFallback
): Promise<AssistantDataContext> {
  const baseCommunities =
    payload.communities && payload.communities.length > 0
      ? payload.communities
      : DEFAULT_COMMUNITIES

  const baseCtx: AssistantDataContext = {
    worker: payload.worker,
    modules: payload.modules,
    progress: payload.progress,
    opportunities: payload.opportunities,
    applications: payload.applications,
    householdItems: payload.householdItems,
    communities: baseCommunities,
    joinedCommunityIds: payload.joinedCommunityIds ?? [],
    peers: payload.peers ?? [],
    partnerRequests: payload.partnerRequests ?? [],
    circlePosts: payload.circlePosts ?? [],
    assessments: [],
    checklists: [],
    certificates: [],
    payouts: [],
    reviews: [],
    directMessagePartnerIds: [],
    impact: null,
  }

  if (!supabase) {
    return baseCtx
  }

  const userId = payload.worker.id

  const [
    skillsRes,
    productsRes,
    profileRes,
    modulesRes,
    progressRes,
    checklistsRes,
    assessmentsRes,
    certsRes,
    oppsRes,
    vendorNamesRes,
    appsRes,
    payoutsRes,
    reviewsRes,
    householdRes,
    communitiesRes,
    membershipsRes,
    peersRes,
    partnerReqsRes,
    postsRes,
    workerNamesRes,
    dmsRes,
    impactRes,
  ] = await Promise.allSettled([
    supabase
      .from('craft_skills')
      .select('slug, label, label_my, is_active')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase
      .from('craft_products')
      .select('id, skill_slug, title, is_active')
      .eq('is_active', true)
      .order('sort_order', { ascending: true }),
    supabase.from('profiles').select('*').eq('id', userId).single(),
    supabase
      .from('learning_modules')
      .select('*')
      .is('archived_at', null)
      .order('order_index', { ascending: true }),
    supabase
      .from('worker_module_progress')
      .select('*')
      .eq('worker_id', userId),
    supabase
      .from('learning_checklists')
      .select('module_id, checked')
      .eq('worker_id', userId),
    supabase
      .from('learning_assessments')
      .select('id, module_id, status, feedback, submitted_at')
      .eq('worker_id', userId)
      .order('submitted_at', { ascending: false }),
    supabase.rpc('worker_craft_certificates', { target_worker: userId }),
    supabase
      .from('opportunities')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(60),
    supabase.rpc('public_vendor_names'),
    supabase
      .from('applications')
      .select('*')
      .eq('worker_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('payout_transactions')
      .select('*')
      .eq('worker_id', userId)
      .order('recorded_at', { ascending: false }),
    supabase
      .from('worker_job_reviews')
      .select('application_id, vendor_name, job_title, rating, recommended, comment')
      .eq('worker_id', userId),
    supabase
      .from('household_items')
      .select('*')
      .eq('worker_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('communities')
      .select('*')
      .order('sort_order', { ascending: true }),
    supabase
      .from('community_memberships')
      .select('community_id')
      .eq('worker_id', userId),
    supabase.rpc('worker_peer_directory'),
    supabase
      .from('learning_partner_requests')
      .select('*')
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`),
    supabase
      .from('circle_posts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(40),
    supabase.rpc('circle_worker_names'),
    supabase
      .from('circle_direct_messages')
      .select('sender_id, recipient_id')
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase.rpc('her_impact'),
  ])

  const okData = <T,>(
    res: PromiseSettledResult<{ data: T | null; error: unknown }>
  ): T | null =>
    res.status === 'fulfilled' && !res.value.error ? res.value.data : null

  const vendorMap = new Map<string, string>()
  const vendorRows = okData(
    vendorNamesRes as PromiseSettledResult<{
      data: Array<{ id: string; name: string; business_name: string | null }> | null
      error: unknown
    }>
  )
  for (const v of vendorRows ?? []) {
    vendorMap.set(v.id, v.business_name || v.name)
  }

  const rawOpps = okData(
    oppsRes as PromiseSettledResult<{ data: Opportunity[] | null; error: unknown }>
  )
  const opportunities = (rawOpps && rawOpps.length > 0 ? rawOpps : baseCtx.opportunities).map(
    (o) => ({
      ...o,
      vendor_name: o.vendor_name || vendorMap.get(o.vendor_id),
    })
  )

  const communities =
    okData(
      communitiesRes as PromiseSettledResult<{
        data: Community[] | null
        error: unknown
      }>
    ) ?? baseCtx.communities

  const communityById = new Map(communities.map((c) => [c.id, c]))
  const workerNameMap = new Map<
    string,
    { name: string; is_work_ready: boolean }
  >()
  const workerNames = okData(
    workerNamesRes as PromiseSettledResult<{
      data: Array<{ id: string; name: string; is_work_ready: boolean }> | null
      error: unknown
    }>
  )
  for (const w of workerNames ?? []) {
    workerNameMap.set(w.id, { name: w.name, is_work_ready: w.is_work_ready })
  }

  const rawPosts = okData(
    postsRes as PromiseSettledResult<{ data: CirclePost[] | null; error: unknown }>
  )
  const circlePosts = (rawPosts ?? baseCtx.circlePosts).map((p) => {
    const author = workerNameMap.get(p.author_id)
    const comm = communityById.get(p.community_id)
    return {
      ...p,
      author_name: p.author_name || author?.name,
      author_is_work_ready: p.author_is_work_ready ?? author?.is_work_ready,
      community_slug: p.community_slug || comm?.slug,
      community_name_my: p.community_name_my || comm?.name_my,
    }
  })

  const memberships = okData(
    membershipsRes as PromiseSettledResult<{
      data: Array<{ community_id: string }> | null
      error: unknown
    }>
  )
  const joinedCommunityIds = memberships
    ? memberships.map((m) => m.community_id)
    : baseCtx.joinedCommunityIds

  const dmRows = okData(
    dmsRes as PromiseSettledResult<{
      data: Array<{ sender_id: string; recipient_id: string }> | null
      error: unknown
    }>
  )
  const dmPartners = Array.from(
    new Set(
      (dmRows ?? []).map((m) =>
        m.sender_id === userId ? m.recipient_id : m.sender_id
      )
    )
  )

  const rawApps = okData(
    appsRes as PromiseSettledResult<{ data: Application[] | null; error: unknown }>
  )
  const oppById = new Map(opportunities.map((o) => [o.id, o]))
  const applications = (rawApps ?? baseCtx.applications).map((a) => ({
    ...a,
    opportunity: a.opportunity ?? oppById.get(a.opportunity_id),
  }))

  return {
    worker:
      okData(
        profileRes as PromiseSettledResult<{ data: Profile | null; error: unknown }>
      ) ?? baseCtx.worker,
    craftSkills:
      okData(
        skillsRes as PromiseSettledResult<{
          data: CraftSkillRecord[] | null
          error: unknown
        }>
      ) ?? undefined,
    craftProducts:
      okData(
        productsRes as PromiseSettledResult<{
          data: CraftProductRecord[] | null
          error: unknown
        }>
      ) ?? undefined,
    modules:
      okData(
        modulesRes as PromiseSettledResult<{
          data: LearningModule[] | null
          error: unknown
        }>
      ) ?? baseCtx.modules,
    progress:
      okData(
        progressRes as PromiseSettledResult<{
          data: WorkerModuleProgress[] | null
          error: unknown
        }>
      ) ?? baseCtx.progress,
    checklists:
      okData(
        checklistsRes as PromiseSettledResult<{
          data: LearningChecklistRecord[] | null
          error: unknown
        }>
      ) ?? [],
    assessments:
      okData(
        assessmentsRes as PromiseSettledResult<{
          data: LearningAssessmentRecord[] | null
          error: unknown
        }>
      ) ?? [],
    certificates:
      okData(
        certsRes as PromiseSettledResult<{
          data: CraftCertificateRecord[] | null
          error: unknown
        }>
      ) ?? [],
    opportunities,
    applications,
    payouts:
      okData(
        payoutsRes as PromiseSettledResult<{
          data: PayoutTransaction[] | null
          error: unknown
        }>
      ) ?? [],
    reviews:
      okData(
        reviewsRes as PromiseSettledResult<{
          data: JobReviewRecord[] | null
          error: unknown
        }>
      ) ?? [],
    householdItems:
      okData(
        householdRes as PromiseSettledResult<{
          data: HouseholdItem[] | null
          error: unknown
        }>
      ) ?? baseCtx.householdItems,
    communities: communities.length > 0 ? communities : DEFAULT_COMMUNITIES,
    joinedCommunityIds,
    peers:
      okData(
        peersRes as PromiseSettledResult<{
          data: PeerWorkerSummary[] | null
          error: unknown
        }>
      ) ?? baseCtx.peers,
    partnerRequests:
      okData(
        partnerReqsRes as PromiseSettledResult<{
          data: LearningPartnerRequest[] | null
          error: unknown
        }>
      ) ?? baseCtx.partnerRequests,
    circlePosts,
    directMessagePartnerIds: dmPartners,
    impact:
      okData(
        impactRes as PromiseSettledResult<{
          data: ImpactSummaryRecord | null
          error: unknown
        }>
      ) ?? null,
  }
}

export const ALL_AI_TOOL_NAMES = [
  'get_worker_profile_and_status',
  'list_skills_and_learning_paths',
  'get_skill_learning_partner_guide',
  'search_opportunities',
  'get_opportunity_learning_roadmap',
  'get_my_applications_and_payouts',
  'get_household_and_daily_plan',
  'list_communities',
  'recommend_communities_and_peers',
  'get_circle_posts',
  'get_platform_impact_and_guidance',
] as const

export type AiToolName = (typeof ALL_AI_TOOL_NAMES)[number]

export const GEMINI_TOOL_DECLARATIONS = [
  {
    name: 'get_worker_profile_and_status',
    description:
      'Fetch the Worker profile, Work-Ready skills, craft certificates, pending/revision assessment feedback, active applications, total MMK earned, recent job reviews, and pending household tasks.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'list_skills_and_learning_paths',
    description:
      'List every craft skill on LatTwel with Learning Path module counts, Worker progress, estimated days to complete, open Opportunities count, and MMK pay range. Use when the Worker asks which skills they can learn or which skill to pick.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'get_skill_learning_partner_guide',
    description:
      'Act as a Learning Partner for a specific craft skill. Returns the active/next Learning Module, full step-by-step instructions, required materials, practice checklist, photo assessment rubric, and any reviewer revision feedback.',
    parameters: {
      type: 'OBJECT',
      properties: {
        skill: {
          type: 'STRING',
          description:
            'Craft skill name or slug (e.g. crochet, embroidery, tatting, needle felting, pipe cleaner crafts, flower boutique).',
        },
        moduleId: {
          type: 'STRING',
          description: 'Optional specific Learning Module UUID to inspect.',
        },
      },
      required: ['skill'],
    },
  },
  {
    name: 'search_opportunities',
    description:
      'Search and rank open handmade production Opportunities with eligibility, fitScore, MMK pay, daily minutes needed, deadline, material provider, delivery method, and Readiness Bridge summary.',
    parameters: {
      type: 'OBJECT',
      properties: {
        skill: {
          type: 'STRING',
          description: 'Optional craft skill filter.',
        },
        query: {
          type: 'STRING',
          description: 'Optional keyword search against opportunity title or description.',
        },
        onlyEligible: {
          type: 'BOOLEAN',
          description: 'If true, return only Opportunities the Worker is currently eligible for.',
        },
        maxDailyMinutes: {
          type: 'INTEGER',
          description: 'Optional maximum daily_minutes_needed filter.',
        },
      },
    },
  },
  {
    name: 'get_opportunity_learning_roadmap',
    description:
      'Resolve a particular Opportunity (by ID, title, or skill) and return the exact step-by-step Learning Modules, materials, assessment photo criteria, estimated days, and daily minutes adjustments required to unlock it.',
    parameters: {
      type: 'OBJECT',
      properties: {
        opportunityId: {
          type: 'STRING',
          description: 'Optional Opportunity UUID.',
        },
        query: {
          type: 'STRING',
          description: 'Opportunity title, product name, or description keywords.',
        },
        skill: {
          type: 'STRING',
          description: 'Optional craft skill fallback.',
        },
      },
    },
  },
  {
    name: 'get_my_applications_and_payouts',
    description:
      'Fetch the Worker applications (applied, assigned, submitted, paid, not_selected), MMK payout transactions, and vendor job reviews.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'get_household_and_daily_plan',
    description:
      'Fetch the Worker Household Routine items, busy hours, daily available minutes, and current Daily Plan sessions.',
    parameters: {
      type: 'OBJECT',
      properties: {},
    },
  },
  {
    name: 'list_communities',
    description:
      'List all LatTwel Circle Communities (craft and life/caregiving communities), whether the Worker joined them, and post counts.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: {
          type: 'STRING',
          description: 'Optional filter: "craft" or "life".',
        },
        query: {
          type: 'STRING',
          description: 'Optional search text.',
        },
      },
    },
  },
  {
    name: 'recommend_communities_and_peers',
    description:
      'Recommend relevant LatTwel Circle Communities, recent discussion posts, and compatible opt-in Peer Workers to talk to when the Worker wants peer communication, advice on children/family/homemaking, stress support, or a craft Learning Partner.',
    parameters: {
      type: 'OBJECT',
      properties: {
        topic: {
          type: 'STRING',
          description:
            'What the Worker wants to talk about (e.g. "difficulty dealing with children", "happy family advice", "crochet buddy").',
        },
        skill: {
          type: 'STRING',
          description: 'Optional craft skill focus.',
        },
        needsEmotionalOrFamilySupport: {
          type: 'BOOLEAN',
          description:
            'Set true when the Worker mentions children, family life, homemaking, stress, loneliness, or wanting someone to talk to.',
        },
      },
    },
  },
  {
    name: 'get_circle_posts',
    description:
      'Fetch recent LatTwel Circle posts, optionally filtered by community slug or search query.',
    parameters: {
      type: 'OBJECT',
      properties: {
        communitySlug: {
          type: 'STRING',
          description: 'Optional Community slug (e.g. caregiving-balance, crochet).',
        },
        query: {
          type: 'STRING',
          description: 'Optional keyword filter.',
        },
        limit: {
          type: 'INTEGER',
          description: 'Max posts to return (default 8).',
        },
      },
    },
  },
  {
    name: 'get_platform_impact_and_guidance',
    description:
      'Fetch platform-wide Impact metrics (Work-Ready Workers, completed Opportunities, total MMK paid) and search Verified Guidance documents.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'Optional topic to search in Verified Guidance.',
        },
      },
    },
  },
] as const

const FAMILY_OR_COMMUNICATION_RE =
  /\b(child|children|kid|kids|parenting|family|happy\s*family|housewife|housewives|homemaker|mother|mom|caregiving|stress|stressed|overwhelmed|lonely|alone|talk\s*to\s*someone|someone\s*to\s*talk|chat\s*with|advice|support|community|group|friend|peers?|learning\s*partner|buddy)\b|ကလေး|မိသားစု|ပျော်ရွှင်|အိမ်ရှင်မ|စကားပြော|အဖော်|အားပေး|အသိုင်းအဝိုင်း|စိတ်ဖိစီး|kalay|khalay|mitharsu|mi\s*thar\s*su|sakarr\s*pyaw|a\s*phaw|aphaw|eain\s*shin\s*ma/i

function isFamilyOrCommunicationTopic(text: string): boolean {
  return FAMILY_OR_COMMUNICATION_RE.test(text)
}

function getModuleAssessmentInfo(moduleId: string): AssessmentCriteriaEntry | null {
  return ASSESSMENT_CRITERIA_MAP[moduleId] ?? null
}

function buildModuleDetail(
  mod: LearningModule,
  ctx: AssistantDataContext
) {
  const rich = RICH_MODULE_BY_ID.get(mod.id)?.mod
  const assessMeta = getModuleAssessmentInfo(mod.id)
  const latestAssessment = (ctx.assessments ?? []).find(
    (a) => a.module_id === mod.id
  )
  const checklist = (ctx.checklists ?? []).find((c) => c.module_id === mod.id)

  return {
    id: mod.id,
    skill: mod.skill,
    title: mod.title,
    summary: mod.summary,
    orderIndex: mod.order_index,
    durationMinutes: mod.duration_minutes,
    difficulty: rich?.difficulty ?? 'Beginner',
    materials: rich?.materials ?? [],
    steps:
      rich?.steps.map(([heading, detail]) => `${heading}: ${detail}`) ??
      mod.steps,
    checklist: rich?.checklist ?? mod.steps,
    checkedIndices: checklist?.checked ?? [],
    outcomes: rich?.outcomes ?? [],
    video: rich?.video ?? null,
    assessment: {
      activity: assessMeta?.activity ?? 'Practice sample photo submission',
      photoGuidance:
        assessMeta?.photoGuidance ??
        'Take a clear, well-lit photo showing the finished work.',
      criteria: assessMeta?.criteria ?? [],
      requiredPhotos: assessMeta?.requiredPhotos ?? 1,
    },
    latestAssessmentStatus: latestAssessment?.status ?? null,
    latestFeedback: latestAssessment?.feedback ?? null,
  }
}

export function executeAiTool(
  name: string,
  rawArgs: Record<string, unknown> | undefined,
  ctx: AssistantDataContext,
  lang: ResponseLanguage = 'my'
): Record<string, unknown> {
  const args = rawArgs ?? {}
  const completedModuleIds = new Set(
    ctx.progress.filter((p) => p.completed).map((p) => p.module_id)
  )
  const openOpps = ctx.opportunities.filter((o) => o.status === 'open')

  switch (name) {
    case 'get_worker_profile_and_status': {
      const totalEarnedMmk = (ctx.payouts ?? [])
        .filter((p) => p.status !== 'failed')
        .reduce((sum, p) => sum + p.amount_mmk, 0)
      return {
        profile: {
          id: ctx.worker.id,
          name: ctx.worker.name,
          skills: ctx.worker.skills,
          isWorkReady: ctx.worker.is_work_ready,
          dailyMinutes: ctx.worker.daily_minutes,
          busyHours: ctx.worker.busy_hours,
          skillGoal: ctx.worker.skill_goal,
          craftInterests: ctx.worker.craft_interests ?? [],
          location: ctx.worker.location ?? null,
          workMode: ctx.worker.work_mode ?? 'remote',
          peerMatchingEnabled: ctx.worker.peer_matching_enabled ?? true,
        },
        completedModulesCount: completedModuleIds.size,
        totalModulesCount: ctx.modules.length,
        certificates: ctx.certificates ?? [],
        recentAssessments: (ctx.assessments ?? []).slice(0, 6),
        activeApplicationsCount: ctx.applications.filter(
          (a) => a.status === 'applied' || a.status === 'assigned' || a.status === 'submitted'
        ).length,
        totalEarnedMmk,
        recentReviews: (ctx.reviews ?? []).slice(0, 4),
        pendingHouseholdCount: ctx.householdItems.filter((i) => !i.done).length,
      }
    }

    case 'list_skills_and_learning_paths': {
      const skillMap = new Map<
        string,
        {
          slug: string
          labelEn: string
          labelMy: string
        }
      >()

      for (const s of ctx.craftSkills ?? []) {
        skillMap.set(s.slug.toLowerCase(), {
          slug: s.slug,
          labelEn: s.label,
          labelMy: s.label_my || SKILL_MYANMAR_LABELS[s.slug.toLowerCase()] || s.label,
        })
      }
      for (const cat of CATALOG_CATEGORIES) {
        if (!skillMap.has(cat.key.toLowerCase())) {
          skillMap.set(cat.key.toLowerCase(), {
            slug: cat.key,
            labelEn: cat.label,
            labelMy: SKILL_MYANMAR_LABELS[cat.key.toLowerCase()] ?? cat.label,
          })
        }
      }

      const skills = Array.from(skillMap.values()).map((entry) => {
        const skillModules = ctx.modules
          .filter(
            (m) =>
              m.skill.toLowerCase() === entry.slug.toLowerCase() &&
              !m.archived_at
          )
          .sort((a, b) => a.order_index - b.order_index)
        const completedModules = skillModules.filter((m) =>
          completedModuleIds.has(m.id)
        ).length
        const remaining = skillModules.filter(
          (m) => !completedModuleIds.has(m.id)
        )
        const totalMinutes = skillModules.reduce(
          (sum, m) => sum + m.duration_minutes,
          0
        )
        const remainingMinutes = remaining.reduce(
          (sum, m) => sum + m.duration_minutes,
          0
        )
        const matchingOpps = openOpps.filter(
          (o) => o.skill_required.toLowerCase() === entry.slug.toLowerCase()
        )
        const pays = matchingOpps.map((o) => o.pay_amount_mmk)
        const products = (ctx.craftProducts ?? [])
          .filter((p) => p.skill_slug.toLowerCase() === entry.slug.toLowerCase())
          .slice(0, 4)
          .map((p) => p.title)

        return {
          slug: entry.slug,
          labelEn: entry.labelEn,
          labelMy: entry.labelMy,
          hasLearningPath: skillModules.length > 0,
          totalModules: skillModules.length,
          completedModules,
          remainingModules: remaining.length,
          totalMinutes,
          remainingMinutes,
          estimatedDays:
            remainingMinutes > 0
              ? Math.ceil(
                  remainingMinutes / Math.max(15, ctx.worker.daily_minutes || 30)
                )
              : 0,
          isWorkReadyInSkill:
            ctx.worker.is_work_ready &&
            ctx.worker.skills
              .map((s) => s.toLowerCase())
              .includes(entry.slug.toLowerCase()),
          openOpportunitiesCount: matchingOpps.length,
          minPayMmk: pays.length > 0 ? Math.min(...pays) : 0,
          maxPayMmk: pays.length > 0 ? Math.max(...pays) : 0,
          sampleProducts: products,
          firstRemainingModule: remaining[0]
            ? {
                id: remaining[0].id,
                title: remaining[0].title,
                durationMinutes: remaining[0].duration_minutes,
                skill: remaining[0].skill,
              }
            : null,
        }
      })

      // Prioritize skills with active Learning Paths & open Opportunities
      skills.sort((a, b) => {
        const aScore =
          (a.hasLearningPath ? 10 : 0) +
          (a.openOpportunitiesCount > 0 ? 5 : 0) +
          (a.slug === ctx.worker.skill_goal.toLowerCase() ? 3 : 0)
        const bScore =
          (b.hasLearningPath ? 10 : 0) +
          (b.openOpportunitiesCount > 0 ? 5 : 0) +
          (b.slug === ctx.worker.skill_goal.toLowerCase() ? 3 : 0)
        return bScore - aScore
      })

      return {
        workerDailyMinutes: ctx.worker.daily_minutes,
        workerSkillGoal: ctx.worker.skill_goal,
        skills,
      }
    }

    case 'get_skill_learning_partner_guide': {
      const requestedSkill =
        resolveSkillSlug(typeof args.skill === 'string' ? args.skill : '') ??
        resolveSkillSlug(ctx.worker.skill_goal) ??
        'crochet'
      const requestedModuleId =
        typeof args.moduleId === 'string' ? args.moduleId : undefined

      const skillModules = ctx.modules
        .filter(
          (m) =>
            m.skill.toLowerCase() === requestedSkill.toLowerCase() &&
            !m.archived_at
        )
        .sort((a, b) => a.order_index - b.order_index)

      if (skillModules.length === 0) {
        return {
          found: false,
          skill: requestedSkill,
          message:
            lang === 'en'
              ? `No Learning Modules found for "${requestedSkill}".`
              : `"${requestedSkill}" အတွက် သင်ခန်းစာများ မတွေ့ရှိသေးပါ။`,
        }
      }

      const activeModule =
        (requestedModuleId
          ? skillModules.find((m) => m.id === requestedModuleId)
          : undefined) ??
        skillModules.find((m) => !completedModuleIds.has(m.id)) ??
        skillModules[skillModules.length - 1]

      const completedCount = skillModules.filter((m) =>
        completedModuleIds.has(m.id)
      ).length

      return {
        found: true,
        skill: requestedSkill,
        skillLabelEn:
          CATALOG_CATEGORIES.find((c) => c.key === requestedSkill)?.label ??
          requestedSkill,
        skillLabelMy: SKILL_MYANMAR_LABELS[requestedSkill] ?? requestedSkill,
        completedCount,
        totalModules: skillModules.length,
        allCompleted: completedCount === skillModules.length,
        activeModule: buildModuleDetail(activeModule, ctx),
        allModulesOverview: skillModules.map((m) => ({
          id: m.id,
          orderIndex: m.order_index,
          title: m.title,
          durationMinutes: m.duration_minutes,
          completed: completedModuleIds.has(m.id),
        })),
      }
    }

    case 'search_opportunities': {
      const skillFilter = resolveSkillSlug(
        typeof args.skill === 'string' ? args.skill : ''
      )
      const query =
        typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
      const onlyEligible = Boolean(args.onlyEligible)
      const maxDailyMinutes =
        typeof args.maxDailyMinutes === 'number' ? args.maxDailyMinutes : null

      const appliedIds = new Set(
        ctx.applications.map((a) => a.opportunity_id)
      )

      const results = openOpps
        .filter((o) => {
          if (
            skillFilter &&
            o.skill_required.toLowerCase() !== skillFilter.toLowerCase()
          ) {
            return false
          }
          if (
            maxDailyMinutes !== null &&
            o.daily_minutes_needed > maxDailyMinutes
          ) {
            return false
          }
          if (query) {
            const hay =
              `${o.title} ${o.description} ${o.skill_required} ${o.vendor_name ?? ''}`.toLowerCase()
            const tokens = query.split(/\s+/).filter((t) => t.length >= 2)
            if (tokens.length > 0 && !tokens.some((t) => hay.includes(t))) {
              return false
            }
          }
          return true
        })
        .map((o) => {
          const fit = evaluateOpportunityFit(
            ctx.worker,
            o,
            ctx.householdItems,
            lang
          )
          const bridge = buildReadinessBridge(
            ctx.worker,
            o,
            ctx.modules,
            ctx.progress,
            lang
          )
          return {
            id: o.id,
            title: o.title,
            description: o.description,
            vendorName: o.vendor_name ?? null,
            skillRequired: o.skill_required,
            quantity: o.quantity,
            payAmountMmk: o.pay_amount_mmk,
            dailyMinutesNeeded: o.daily_minutes_needed,
            deadlineDate: o.deadline_date,
            location: o.location ?? null,
            workMode: o.work_mode ?? 'remote',
            materialProvider: o.material_provider ?? null,
            deliveryMethod: o.delivery_method ?? null,
            alreadyApplied: appliedIds.has(o.id),
            eligible: fit.match.eligible,
            fitScore: fit.fitScore,
            reasons: fit.reasonsMy,
            missingModulesCount: bridge.missingModules.length,
            estimatedBridgeDays: bridge.estimatedDays,
            readinessSummary: bridge.summaryMy,
          }
        })
        .filter((item) => (!onlyEligible ? true : item.eligible))
        .sort((a, b) => b.fitScore - a.fitScore)
        .slice(0, 12)

      return {
        totalOpenCount: openOpps.length,
        opportunities: results,
      }
    }

    case 'get_opportunity_learning_roadmap': {
      const oppId =
        typeof args.opportunityId === 'string' ? args.opportunityId : undefined
      const rawQuery =
        typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
      const skillHint = resolveSkillSlug(
        typeof args.skill === 'string' ? args.skill : ''
      )

      let target: Opportunity | undefined = oppId
        ? ctx.opportunities.find((o) => o.id === oppId)
        : undefined

      if (!target && rawQuery) {
        const queryTokens = rawQuery
          .split(/[^a-z0-9\u1000-\u109F]+/)
          .filter((t) => t.length >= 2)
        const scored = openOpps
          .map((o) => {
            const hay = `${o.title} ${o.description} ${o.skill_required}`.toLowerCase()
            let s = 0
            if (hay.includes(rawQuery)) s += 20
            for (const tok of queryTokens) {
              if (hay.includes(tok)) s += 4
            }
            const resolvedFromQuery = resolveSkillSlug(rawQuery)
            if (
              resolvedFromQuery &&
              o.skill_required.toLowerCase() === resolvedFromQuery.toLowerCase()
            ) {
              s += 6
            }
            return { o, s }
          })
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s)
        target = scored[0]?.o
      }

      if (!target && skillHint) {
        target = openOpps.find(
          (o) => o.skill_required.toLowerCase() === skillHint.toLowerCase()
        )
      }

      if (!target) {
        return {
          found: false,
          message:
            lang === 'en'
              ? 'No matching Opportunity was found.'
              : 'ကိုက်ညီသော အလုပ်အခွင့်အလမ်း မတွေ့ရှိပါ။',
        }
      }

      const fit = evaluateOpportunityFit(
        ctx.worker,
        target,
        ctx.householdItems,
        lang
      )
      const bridge = buildReadinessBridge(
        ctx.worker,
        target,
        ctx.modules,
        ctx.progress,
        lang
      )
      const alreadyApplied = ctx.applications.some(
        (a) => a.opportunity_id === target.id
      )

      return {
        found: true,
        opportunity: {
          id: target.id,
          title: target.title,
          description: target.description,
          vendorName: target.vendor_name ?? null,
          skillRequired: target.skill_required,
          quantity: target.quantity,
          payAmountMmk: target.pay_amount_mmk,
          dailyMinutesNeeded: target.daily_minutes_needed,
          deadlineDate: target.deadline_date,
          materialProvider: target.material_provider ?? null,
          deliveryMethod: target.delivery_method ?? null,
          alreadyApplied,
        },
        eligible: fit.match.eligible,
        fitReasons: fit.reasonsMy,
        roadmap: {
          neededSkill: bridge.neededSkill,
          totalMissingMinutes: bridge.totalMissingMinutes,
          estimatedDays: bridge.estimatedDays,
          extraDailyMinutesNeeded: bridge.extraDailyMinutesNeeded,
          summary: bridge.summaryMy,
          missingModules: bridge.missingModules.map((m) => {
            const d = buildModuleDetail(m, ctx)
            return {
              id: d.id,
              orderIndex: d.orderIndex,
              title: d.title,
              durationMinutes: d.durationMinutes,
              materials: d.materials,
              steps: d.steps,
              assessmentActivity: d.assessment.activity,
              photoGuidance: d.assessment.photoGuidance,
              assessmentCriteria: d.assessment.criteria,
              requiredPhotos: d.assessment.requiredPhotos,
            }
          }),
        },
      }
    }

    case 'get_my_applications_and_payouts': {
      return {
        applications: ctx.applications.slice(0, 15).map((a) => ({
          id: a.id,
          opportunityId: a.opportunity_id,
          opportunityTitle: a.opportunity?.title ?? null,
          skillRequired: a.opportunity?.skill_required ?? null,
          payAmountMmk: a.opportunity?.pay_amount_mmk ?? null,
          deadlineDate: a.opportunity?.deadline_date ?? null,
          status: a.status,
          submittedAt: a.submitted_at ?? null,
          paidAt: a.paid_at ?? null,
        })),
        payouts: (ctx.payouts ?? []).slice(0, 15),
        reviews: (ctx.reviews ?? []).slice(0, 10),
      }
    }

    case 'get_household_and_daily_plan': {
      return {
        dailyMinutes: ctx.worker.daily_minutes,
        busyHours: ctx.worker.busy_hours,
        dailyPlan: ctx.worker.daily_plan_json,
        pendingItems: ctx.householdItems.filter((i) => !i.done).slice(0, 20),
        completedItemsCount: ctx.householdItems.filter((i) => i.done).length,
      }
    }

    case 'list_communities': {
      const cat =
        args.category === 'craft' || args.category === 'life'
          ? args.category
          : null
      const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
      const joinedSet = new Set(ctx.joinedCommunityIds)

      const list = ctx.communities
        .filter((c) => (!cat ? true : c.category === cat))
        .filter((c) => {
          if (!q) return true
          return `${c.slug} ${c.name_en} ${c.name_my} ${c.description_my}`
            .toLowerCase()
            .includes(q)
        })
        .map((c) => ({
          id: c.id,
          slug: c.slug,
          nameEn: c.name_en,
          nameMy: c.name_my,
          descriptionMy: c.description_my,
          category: c.category,
          skillSlug: c.skill_slug,
          isJoined: joinedSet.has(c.id),
          postCount:
            c.post_count ??
            ctx.circlePosts.filter((p) => p.community_id === c.id).length,
        }))

      return { communities: list }
    }

    case 'recommend_communities_and_peers': {
      const topic = typeof args.topic === 'string' ? args.topic : ''
      const skillArg = resolveSkillSlug(
        typeof args.skill === 'string' ? args.skill : ''
      )
      const needsSupport =
        Boolean(args.needsEmotionalOrFamilySupport) ||
        isFamilyOrCommunicationTopic(topic)
      const joinedSet = new Set(ctx.joinedCommunityIds)
      const joinedSlugs = ctx.communities
        .filter((c) => joinedSet.has(c.id))
        .map((c) => c.slug)

      // 1. Rank Communities (both joined and unjoined can be recommended when relevant)
      const baseCommunityScores = new Map(
        scoreCommunitySuggestions(
          {
            skill_goal: skillArg ?? ctx.worker.skill_goal,
            craft_interests: ctx.worker.craft_interests ?? [],
            is_work_ready: ctx.worker.is_work_ready,
          },
          ctx.communities,
          new Set<string>()
        ).map((r) => [r.community.id, r])
      )

      const rankedCommunities = ctx.communities
        .map((c) => {
          let score = baseCommunityScores.get(c.id)?.score ?? 45
          let reasonEn = `${c.name_en} connects Workers sharing similar goals.`
          let reasonMy = baseCommunityScores.get(c.id)?.reasonMy ?? c.description_my

          if (needsSupport) {
            if (c.slug === 'caregiving-balance') {
              score += 55
              reasonEn =
                'A dedicated Workers-only Community for parenting, family routines, and balancing caregiving with flexible work.'
              reasonMy =
                'ကလေးပြုစုစောင့်ရှောက်မှု၊ မိသားစုတာဝန်နှင့် အလုပ်ချိန်ကို ဟန်ချက်ညီအောင် မျှဝေအကြံဉာဏ်ယူနိုင်သည့် အဓိက Community ဖြစ်ပါသည်။'
            } else if (c.slug === 'general-lounge') {
              score += 35
              reasonEn =
                'A warm lounge to talk openly with fellow Workers, share daily life, and encourage each other.'
              reasonMy =
                'လုပ်သားအချင်းချင်း စိတ်အေးလက်အေး စကားပြောပြီး နေ့စဉ်အတွေ့အကြုံများ ဖလှယ်အားပေးနိုင်သော နေရာဖြစ်ပါသည်။'
            }
          }

          if (
            skillArg &&
            c.skill_slug?.toLowerCase() === skillArg.toLowerCase()
          ) {
            score += 45
            reasonEn = `Connect with Workers practicing ${c.name_en}, sharing stitch tips and feedback.`
            reasonMy = `${c.name_my} လေ့လာနေသူများနှင့် လက်ရာနည်းစနစ်များ အတူဆွေးနွေးနိုင်ပါသည်။`
          }

          if (
            /price|pricing|first\s*job|first\s*order|ဈေးနှုန်း|ပထမဆုံး/i.test(
              topic
            ) &&
            c.slug === 'first-opportunity'
          ) {
            score += 45
            reasonEn =
              'Get practical advice from Workers on pricing, quality checks, and completing your first Opportunity.'
          }

          return {
            id: c.id,
            slug: c.slug,
            nameEn: c.name_en,
            nameMy: c.name_my,
            category: c.category,
            isJoined: joinedSet.has(c.id),
            score,
            reason: lang === 'en' ? reasonEn : reasonMy,
          }
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)

      // 2. Rank Opt-in Peers (STRICTLY exclude self & peer_matching_enabled === false)
      const mySummary: PeerWorkerSummary = {
        id: ctx.worker.id,
        name: ctx.worker.name,
        bio: ctx.worker.bio ?? '',
        skill_goal: skillArg ?? ctx.worker.skill_goal,
        craft_interests: ctx.worker.craft_interests ?? [],
        skills: ctx.worker.skills,
        is_work_ready: ctx.worker.is_work_ready,
        work_mode: ctx.worker.work_mode ?? 'remote',
        daily_minutes: ctx.worker.daily_minutes,
        location: ctx.worker.location ?? null,
        peer_matching_enabled: true,
        joined_community_slugs: joinedSlugs,
        posts_count: 0,
      }

      const eligiblePeers = ctx.peers.filter(
        (p) => p.id !== ctx.worker.id && p.peer_matching_enabled === true
      )
      const peerMatchMap = new Map(
        scorePeerMatches(
          mySummary,
          eligiblePeers,
          joinedSlugs,
          ctx.partnerRequests
        ).map((m) => [m.worker.id, m])
      )

      const rankedPeers = eligiblePeers
        .map((p) => {
          const base = peerMatchMap.get(p.id)
          let score = base?.score ?? 40
          const bioLower = (p.bio ?? '').toLowerCase()
          const inFamilyComm = p.joined_community_slugs.some(
            (s) => s === 'caregiving-balance' || s === 'general-lounge'
          )
          const hasFamilyBio =
            /child|kid|family|care|ကလေး|မိသားစု|အိမ်|ကျောင်း/i.test(bioLower)

          if (needsSupport) {
            if (inFamilyComm) score += 25
            if (hasFamilyBio) score += 20
          }
          if (
            skillArg &&
            (p.skill_goal.toLowerCase() === skillArg.toLowerCase() ||
              p.craft_interests.some(
                (i) => i.toLowerCase() === skillArg.toLowerCase()
              ) ||
              p.skills.some((s) => s.toLowerCase() === skillArg.toLowerCase()))
          ) {
            score += 25
          }

          const sharedTopic = needsSupport
            ? lang === 'en'
              ? 'Family & Caregiving Balance'
              : 'မိသားစုနှင့် အချိန်စီမံခန့်ခွဲမှု'
            : skillArg ?? p.skill_goal

          const reason =
            lang === 'en'
              ? needsSupport && (inFamilyComm || hasFamilyBio)
                ? `${p.name} is active in family & caregiving discussions and balances ${p.skill_goal} from home (${p.daily_minutes} min/day).`
                : `${p.name} shares your interest in ${sharedTopic} (${p.daily_minutes} min/day).`
              : base?.reasonsMy?.[0] ??
                `${p.name} သည် ${sharedTopic} နှင့် မိသားစုအချိန် ဟန်ချက်ညီအောင် အတူမျှဝေနိုင်မည့် လုပ်သားဖြစ်ပါသည်။`

          const icebreaker =
            lang === 'en'
              ? needsSupport
                ? `Hi ${p.name}! I saw we are both balancing family care and craft learning. Would love to chat and share tips!`
                : `Hi ${p.name}! I am learning ${sharedTopic} too—would you like to connect as Learning Partners?`
              : needsSupport
                ? `မင်္ဂလာပါ ${p.name} ရေ! ကလေးတွေနဲ့ မိသားစုတာဝန်ကြား လက်မှုလေ့လာရင်း အတွေ့အကြုံလေးတွေ စကားပြောဖလှယ်ချင်ပါတယ်ရှင်။`
                : base?.icebreakerMy ??
                  `မင်္ဂလာပါ ${p.name} ရေ! ${sharedTopic} နဲ့ ပတ်သက်ပြီး အတူတူ လေ့လာဖို့ စကားပြောချင်ပါတယ်ရှင်။`

          return {
            id: p.id,
            name: p.name,
            bio: p.bio,
            skillGoal: p.skill_goal,
            isWorkReady: p.is_work_ready,
            location: p.location,
            sharedTopic,
            reason,
            icebreaker,
            score,
          }
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)

      const topSlugs = new Set(rankedCommunities.map((c) => c.slug))
      const relatedPosts = ctx.circlePosts
        .filter((p) => {
          if (p.community_slug && topSlugs.has(p.community_slug)) return true
          if (
            needsSupport &&
            /child|family|care|ကလေး|မိသားစု/i.test(`${p.title} ${p.content}`)
          ) {
            return true
          }
          return false
        })
        .slice(0, 3)
        .map((p) => ({
          id: p.id,
          title: p.title,
          tag: p.tag,
          authorName: p.author_name ?? null,
          communitySlug: p.community_slug ?? null,
          likesCount: p.likes_count,
          commentsCount: p.comments_count,
        }))

      return {
        communities: rankedCommunities,
        peers: rankedPeers,
        relatedPosts,
      }
    }

    case 'get_circle_posts': {
      const slug =
        typeof args.communitySlug === 'string'
          ? args.communitySlug.trim().toLowerCase()
          : ''
      const q = typeof args.query === 'string' ? args.query.trim().toLowerCase() : ''
      const limit =
        typeof args.limit === 'number' ? Math.max(1, Math.min(15, args.limit)) : 8

      const posts = ctx.circlePosts
        .filter((p) => {
          if (slug && (p.community_slug ?? '').toLowerCase() !== slug) {
            return false
          }
          if (q) {
            return `${p.title} ${p.content} ${p.tag}`.toLowerCase().includes(q)
          }
          return true
        })
        .slice(0, limit)
        .map((p) => ({
          id: p.id,
          title: p.title,
          tag: p.tag,
          contentSnippet: p.content.slice(0, 220),
          authorName: p.author_name ?? null,
          communitySlug: p.community_slug ?? null,
          likesCount: p.likes_count,
          commentsCount: p.comments_count,
        }))

      return { posts }
    }

    case 'get_platform_impact_and_guidance': {
      const query = typeof args.query === 'string' ? args.query.trim() : ''
      const rag = query
        ? retrieveVerifiedGuidance(query, 3)
        : { matches: [], confident: false, outOfCorpusLegal: false }
      return {
        impact: ctx.impact ?? {
          work_ready_workers: null,
          completed_opportunities: null,
          total_compensation_mmk: null,
        },
        citations: rag.matches.map((c) => ({
          id: c.id,
          title: lang === 'en' ? c.sourceTitleEn : c.sourceTitleMy,
          summary: lang === 'en' ? c.summaryEn : c.summaryMy,
          keyPoints: lang === 'en' ? c.keyPointsEn : c.keyPointsMy,
        })),
      }
    }

    default:
      return { error: `Unknown tool: ${name}` }
  }
}
