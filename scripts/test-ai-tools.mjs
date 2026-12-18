import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

import { DEFAULT_COMMUNITIES } from '../src/lib/circle/catalog.ts'
import { containsMyanmarScript } from '../src/lib/ai/language.ts'
import { runDeterministicAssistant } from '../src/lib/ai/fallback-orchestrator.ts'
import {
  ALL_AI_TOOL_NAMES,
  GEMINI_TOOL_DECLARATIONS,
  executeAiTool,
} from '../src/lib/ai/tools.ts'
import { AssistantTurnResponseSchema } from '../src/types/assistant.ts'

const worker = {
  id: '22222222-2222-4222-8222-222222222201',
  name: 'သီရိ',
  role: 'worker',
  business_name: null,
  bio: 'Balancing family care and learning handmade crafts.',
  skills: [],
  is_work_ready: false,
  experienced: false,
  daily_minutes: 30,
  busy_hours: 'Morning 7:00-9:00',
  skill_goal: 'crochet',
  craft_interests: ['crochet', 'embroidery'],
  location: 'Yangon',
  work_mode: 'remote',
  practice_sample_url: null,
  daily_plan_json: null,
  peer_matching_enabled: true,
  created_at: new Date().toISOString(),
}

const modules = [
  {
    id: '72a00000-0000-4000-8000-000000000001',
    skill: 'crochet',
    title: 'Foundation Chain & Tension Control',
    summary: 'Make a foundation chain with evenly sized stitches.',
    steps: ['Tie a slip knot', 'Count 15 foundation chains', 'Check loops for even tension'],
    order_index: 1,
    duration_minutes: 25,
    requires_practice_sample: true,
  },
  {
    id: '72a00000-0000-4000-8000-000000000002',
    skill: 'crochet',
    title: 'Single Crochet Rows & Edge Counting',
    summary: 'Work single crochet rows with consistent stitch counts and straight edges.',
    steps: ['Work three single crochet rows', 'Count 14 stitches per row'],
    order_index: 2,
    duration_minutes: 45,
    requires_practice_sample: true,
  },
  {
    id: '72a00000-0000-4000-8000-000000000003',
    skill: 'crochet',
    title: 'Square Crochet Coaster – Final Project',
    summary: 'Make a flat square crochet coaster and finish its edges.',
    steps: ['Crochet a flat square coaster', 'Weave in all yarn ends'],
    order_index: 3,
    duration_minutes: 110,
    requires_practice_sample: true,
  },
  {
    id: '72a00000-0000-4000-8000-000000000013',
    skill: 'embroidery',
    title: 'Embroidery Tools & Basic Stitches',
    summary: 'Practice running, back, and satin stitches cleanly on fabric.',
    steps: ['Stretch fabric in hoop', 'Stitch three basic lines'],
    order_index: 1,
    duration_minutes: 25,
    requires_practice_sample: true,
  },
  {
    id: '72a00000-0000-4000-8000-000000000014',
    skill: 'embroidery',
    title: 'Floral Embroidery & Stitch Patterns',
    summary: 'Combine leaves and floral petals with balanced tension.',
    steps: ['Transfer floral motif', 'Stitch petals and leaves'],
    order_index: 2,
    duration_minutes: 45,
    requires_practice_sample: true,
  },
  {
    id: '72a00000-0000-4000-8000-000000000015',
    skill: 'embroidery',
    title: 'Handmade Floral Embroidery Hoop – Final Project',
    summary: 'Complete a framed floral embroidery hoop ready for sale.',
    steps: ['Complete full floral design', 'Finish back cleanly'],
    order_index: 3,
    duration_minutes: 95,
    requires_practice_sample: true,
  },
]

const opportunities = [
  {
    id: 'opp-coaster',
    vendor_id: 'v-1',
    vendor_name: 'Shwe Craft Atelier',
    title: 'Cotton Crochet Coaster Set (30 pcs)',
    description: 'Make matching 10 cm cotton coasters with flat edges.',
    skill_required: 'crochet',
    quantity: 30,
    pay_amount_mmk: 90000,
    daily_minutes_needed: 30,
    material_provider: 'vendor',
    delivery_method: 'vendor_pickup',
    location: 'Yangon',
    work_mode: 'remote',
    deadline_date: '2026-12-30',
    status: 'open',
    created_at: new Date().toISOString(),
  },
  {
    id: 'opp-embroidery',
    vendor_id: 'v-2',
    vendor_name: 'Inya Linen Studio',
    title: 'Floral Embroidery Hoop Gift Set (10 pcs)',
    description: 'Hand-embroidered floral hoops on cotton linen.',
    skill_required: 'embroidery',
    quantity: 10,
    pay_amount_mmk: 120000,
    daily_minutes_needed: 45,
    material_provider: 'vendor',
    delivery_method: 'worker_delivery',
    location: 'Yangon',
    work_mode: 'remote',
    deadline_date: '2026-12-28',
    status: 'open',
    created_at: new Date().toISOString(),
  },
]

const peers = [
  {
    id: '22222222-2222-4222-8222-222222222202',
    name: 'မေသူ',
    bio: 'မိသားစုနှင့် ကလေးနှစ်ယောက်ကို ပြုစုရင်း ဇာထိုးပညာ လေ့လာပြီး အိမ်တွင်းဝင်ငွေ ရှာဖွေနေသူပါ။',
    skill_goal: 'crochet',
    craft_interests: ['crochet', 'embroidery'],
    skills: ['crochet'],
    is_work_ready: true,
    work_mode: 'remote',
    daily_minutes: 30,
    location: 'Yangon',
    peer_matching_enabled: true,
    joined_community_slugs: ['crochet', 'caregiving-balance', 'general-lounge'],
    posts_count: 5,
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    name: 'အေးမြတ်',
    bio: 'ပန်းထိုးပညာ စတင်လေ့လာနေပြီး ကလေးကျောင်းပို့ချိန်ကြား လေ့ကျင့်နေပါတယ်။',
    skill_goal: 'embroidery',
    craft_interests: ['embroidery'],
    skills: [],
    is_work_ready: false,
    work_mode: 'remote',
    daily_minutes: 35,
    location: 'Mandalay',
    peer_matching_enabled: true,
    joined_community_slugs: ['embroidery', 'caregiving-balance'],
    posts_count: 2,
  },
  {
    id: '22222222-2222-4222-8222-222222222299',
    name: 'Private Worker',
    bio: 'Do not recommend me',
    skill_goal: 'crochet',
    craft_interests: ['crochet'],
    skills: ['crochet'],
    is_work_ready: true,
    work_mode: 'remote',
    daily_minutes: 30,
    location: 'Yangon',
    peer_matching_enabled: false,
    joined_community_slugs: ['caregiving-balance'],
    posts_count: 1,
  },
]

const dataCtx = {
  worker,
  modules,
  progress: [
    {
      worker_id: worker.id,
      module_id: '72a00000-0000-4000-8000-000000000001',
      completed: true,
      practice_sample_url: null,
      completed_at: new Date().toISOString(),
    },
  ],
  assessments: [
    {
      id: 'assess-1',
      module_id: '72a00000-0000-4000-8000-000000000002',
      status: 'revision',
      feedback: 'Keep edge stitch count even at 14 stitches per row.',
      submitted_at: new Date().toISOString(),
    },
  ],
  certificates: [],
  opportunities,
  applications: [],
  payouts: [],
  reviews: [],
  householdItems: [],
  communities: DEFAULT_COMMUNITIES,
  joinedCommunityIds: ['c1111111-1111-4111-8111-111111111101'],
  peers,
  partnerRequests: [],
  circlePosts: [
    {
      id: 'post-family-1',
      author_id: peers[0].id,
      author_name: peers[0].name,
      community_id: 'c1111111-1111-4111-8111-111111111107',
      community_slug: 'caregiving-balance',
      community_name_my: 'မိသားစုနှင့် အချိန်စီမံခန့်ခွဲမှု',
      title: 'ကလေးများနှင့် ပျော်ရွှင်သော မိသားစုအချိန် ညှိယူနည်း',
      tag: 'Support',
      content: 'ကလေးတွေ အိပ်ချိန်နဲ့ ကျောင်းချိန်ကြား စိတ်အေးအေးထားပြီး ညှိယူနည်းလေးတွေ မျှဝေပါတယ်။',
      image_url: null,
      likes_count: 12,
      comments_count: 4,
      created_at: new Date().toISOString(),
    },
  ],
}

test('1. All 11 Supabase AI data tools are registered for Gemini function calling', () => {
  assert.ok(ALL_AI_TOOL_NAMES.length >= 11)
  assert.equal(GEMINI_TOOL_DECLARATIONS.length, ALL_AI_TOOL_NAMES.length)
  for (const required of [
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
  ]) {
    assert.ok(ALL_AI_TOOL_NAMES.includes(required), `Missing tool ${required}`)
  }
})

test('2. list_skills_and_learning_paths returns all platform skills with market demand & progress', () => {
  const result = executeAiTool('list_skills_and_learning_paths', {}, dataCtx, 'en')
  assert.ok(Array.isArray(result.skills))
  assert.ok(result.skills.length >= 6)
  const crochet = result.skills.find((s) => s.slug === 'crochet')
  assert.ok(crochet)
  assert.equal(crochet.completedModules, 1)
  assert.equal(crochet.remainingModules, 2)
  assert.equal(crochet.openOpportunitiesCount, 1)
  assert.equal(crochet.maxPayMmk, 90000)
})

test('3. get_opportunity_learning_roadmap resolves a specific opportunity and ordered modules', () => {
  const result = executeAiTool(
    'get_opportunity_learning_roadmap',
    { query: 'Floral Embroidery Hoop' },
    dataCtx,
    'en'
  )
  assert.equal(result.found, true)
  assert.equal(result.opportunity.id, 'opp-embroidery')
  assert.equal(result.roadmap.missingModules.length, 3)
  assert.equal(result.roadmap.extraDailyMinutesNeeded, 15)
  assert.ok(result.roadmap.missingModules[0].materials.length > 0)
  assert.ok(result.roadmap.missingModules[0].assessmentCriteria.length > 0)
})

test('4. get_skill_learning_partner_guide returns step-by-step coaching + revision feedback', () => {
  const result = executeAiTool(
    'get_skill_learning_partner_guide',
    { skill: 'crochet' },
    dataCtx,
    'en'
  )
  assert.equal(result.found, true)
  assert.equal(result.activeModule.id, '72a00000-0000-4000-8000-000000000002')
  assert.ok(result.activeModule.steps.length > 0)
  assert.ok(result.activeModule.materials.length > 0)
  assert.ok(result.activeModule.assessment.criteria.length > 0)
  assert.equal(result.activeModule.latestAssessmentStatus, 'revision')
  assert.ok(result.activeModule.latestFeedback.includes('14 stitches'))
})

test('5. recommend_communities_and_peers recommends family/caregiving community & opt-in peers only', () => {
  const result = executeAiTool(
    'recommend_communities_and_peers',
    {
      topic: 'difficulty dealing with children and want advice for a happy family',
      needsEmotionalOrFamilySupport: true,
    },
    dataCtx,
    'en'
  )
  assert.ok(result.communities.length > 0)
  assert.equal(result.communities[0].slug, 'caregiving-balance')
  assert.ok(result.peers.length > 0)
  // Must NEVER recommend opted-out private peer
  assert.equal(
    result.peers.some((p) => p.id === '22222222-2222-4222-8222-222222222299'),
    false
  )
  assert.ok(result.relatedPosts.length > 0)
})

test('6. Deterministic Mode 3: asking which skills to learn (EN & MY)', () => {
  const enRes = runDeterministicAssistant({
    text: 'Which skills can I learn on LatTwel to start earning?',
    worker,
    householdItems: [],
    modules,
    progress: dataCtx.progress,
    opportunities,
    applications: [],
    communities: DEFAULT_COMMUNITIES,
    peers,
  })
  assert.equal(AssistantTurnResponseSchema.safeParse(enRes).success, true)
  assert.equal(enRes.language, 'en')
  assert.equal(containsMyanmarScript(enRes.reply), false)
  assert.ok(/crochet/i.test(enRes.reply) && /embroidery/i.test(enRes.reply))
  assert.ok(enRes.confirmActions.some((a) => a.type === 'open_learning_module'))

  const myRes = runDeterministicAssistant({
    text: 'bhar skill tway thin lo ya ma lae',
    worker,
    householdItems: [],
    modules,
    progress: dataCtx.progress,
    opportunities,
    applications: [],
    communities: DEFAULT_COMMUNITIES,
    peers,
  })
  assert.equal(myRes.language, 'my')
  assert.equal(containsMyanmarScript(myRes.reply), true)
})

test('7. Deterministic Mode 3: how to learn skills to acquire a particular Opportunity', () => {
  const res = runDeterministicAssistant({
    text: 'How can I learn the skills to get the Floral Embroidery Hoop opportunity?',
    worker,
    householdItems: [],
    modules,
    progress: dataCtx.progress,
    opportunities,
    applications: [],
    communities: DEFAULT_COMMUNITIES,
    peers,
  })
  assert.equal(AssistantTurnResponseSchema.safeParse(res).success, true)
  assert.equal(res.language, 'en')
  assert.equal(containsMyanmarScript(res.reply), false)
  assert.ok(res.reply.includes('Floral Embroidery Hoop'))
  assert.ok(res.reply.includes('Embroidery Tools & Basic Stitches'))
  assert.ok(res.confirmActions.some((a) => a.type === 'open_learning_module' && a.skill === 'embroidery'))
})

test('8. Deterministic Mode 3: AI acts as Learning Partner for a particular skill', () => {
  const res = runDeterministicAssistant({
    text: 'Be my learning partner for crochet and coach me on my next module',
    worker,
    householdItems: [],
    modules,
    progress: dataCtx.progress,
    opportunities,
    applications: [],
    communities: DEFAULT_COMMUNITIES,
    peers,
  })
  assert.equal(AssistantTurnResponseSchema.safeParse(res).success, true)
  assert.equal(res.language, 'en')
  assert.equal(containsMyanmarScript(res.reply), false)
  assert.ok(res.reply.includes('Single Crochet Rows & Edge Counting'))
  assert.ok(res.confirmActions.some((a) => a.type === 'open_learning_module'))
})

test('9. Deterministic Mode 3: child/family difficulty recommends Caregiving Community & Peers to talk to', () => {
  const enRes = runDeterministicAssistant({
    text: 'I am having difficulty dealing with my children and want advice for a happy family from other homemakers. Who can I talk to?',
    worker,
    householdItems: [],
    modules,
    progress: dataCtx.progress,
    opportunities,
    applications: [],
    communities: DEFAULT_COMMUNITIES,
    peers,
  })
  assert.equal(AssistantTurnResponseSchema.safeParse(enRes).success, true)
  assert.equal(enRes.language, 'en')
  assert.ok(enRes.confirmActions.some((a) => a.type === 'open_community' && a.slug === 'caregiving-balance'))
  assert.ok(enRes.confirmActions.some((a) => a.type === 'connect_peer' && a.workerId === peers[0].id))
  assert.equal(
    enRes.confirmActions.some((a) => a.type === 'connect_peer' && a.workerId === '22222222-2222-4222-8222-222222222299'),
    false
  )

  const myRes = runDeterministicAssistant({
    text: 'ကလေးတွေနဲ့ အဆင်ပြေပြီး ပျော်ရွှင်တဲ့မိသားစုဖြစ်အောင် တခြားအိမ်ရှင်မတွေနဲ့ စကားပြောပြီး အကြံဉာဏ်ယူချင်တယ်',
    worker,
    householdItems: [],
    modules,
    progress: dataCtx.progress,
    opportunities,
    applications: [],
    communities: DEFAULT_COMMUNITIES,
    peers,
  })
  assert.equal(myRes.language, 'my')
  assert.equal(containsMyanmarScript(myRes.reply), true)
  assert.ok(myRes.confirmActions.some((a) => a.type === 'open_community' && a.slug === 'caregiving-balance'))
  assert.ok(myRes.confirmActions.some((a) => a.type === 'connect_peer'))
})

test('10. Phone Call UI is completely removed from Assistant page and Drawer', () => {
  const assistantPage = readFileSync('src/app/assistant/page.tsx', 'utf8')
  const assistantDrawer = readFileSync('src/components/assistant/AssistantDrawer.tsx', 'utf8')
  for (const forbidden of ['LiveCallOverlay', 'PhoneCall', 'liveCallOpen']) {
    assert.equal(assistantPage.includes(forbidden), false, `Found ${forbidden} in assistant/page.tsx`)
    assert.equal(assistantDrawer.includes(forbidden), false, `Found ${forbidden} in AssistantDrawer.tsx`)
  }
  assert.equal(existsSync('src/components/assistant/LiveCallOverlay.tsx'), false)
})
