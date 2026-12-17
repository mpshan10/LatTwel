import type {
  Application,
  CirclePost,
  ImpactReportData,
  LearningModule,
  Opportunity,
  Profile,
  WorkerModuleProgress,
} from '@/types/domain'

export const PREVIEW_WORKER_ID = '22222222-2222-4222-8222-222222222201'
export const PREVIEW_MAY_ID = '22222222-2222-4222-8222-222222222202'
export const PREVIEW_VENDOR_ID = '33333333-3333-4333-8333-333333333301'
export const PREVIEW_VENDOR_2_ID = '33333333-3333-4333-8333-333333333302'

export const SEED_LEARNING_MODULES: LearningModule[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    skill: 'crochet',
    title: 'Foundation Chain & Tension Control',
    summary:
      'Create a slip knot and practice 15 evenly sized chain stitches for consistent sizing.',
    steps: [
      'Tie a relaxed slip knot on a 4.0mm hook',
      'Yarn over and pull through 15 foundation chains',
      'Measure swatch width to verify even loop tension',
    ],
    order_index: 1,
    duration_minutes: 15,
    requires_practice_sample: false,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    skill: 'crochet',
    title: 'Single Crochet Rows & Edge Counting',
    summary:
      'Work three clean rows of single crochet while counting stitches to keep edges straight.',
    steps: [
      'Insert hook into second chain from hook',
      'Complete 3 rows of 14 single crochet stitches',
      'Count each row to ensure straight vertical borders',
    ],
    order_index: 2,
    duration_minutes: 20,
    requires_practice_sample: false,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    skill: 'crochet',
    title: 'Finished Cotton Coaster Practice Sample',
    summary:
      'Crochet a flat 10cm cotton coaster, weave in loose ends, and upload your Practice Sample photo.',
    steps: [
      'Work 10 rows of cotton single crochet',
      'Weave in tail ends neatly on the reverse side',
      'Photograph your flat coaster in natural daylight and upload below',
    ],
    order_index: 3,
    duration_minutes: 30,
    requires_practice_sample: true,
  },
]

export interface PreviewDataset {
  profiles: Profile[]
  modules: LearningModule[]
  progress: WorkerModuleProgress[]
  opportunities: Opportunity[]
  applications: Application[]
  posts: CirclePost[]
}

export function createInitialPreviewDataset(): PreviewDataset {
  const now = new Date()
  const isoDaysAgo = (days: number) =>
    new Date(now.getTime() - days * 86400000).toISOString()
  const dateDaysFromNow = (days: number) =>
    new Date(now.getTime() + days * 86400000).toISOString().slice(0, 10)

  const profiles: Profile[] = [
    {
      id: PREVIEW_WORKER_ID,
      name: 'Thiri',
      role: 'worker',
      business_name: null,
      skills: [],
      is_work_ready: false,
      experienced: false,
      daily_minutes: 30,
      busy_hours: '7:00–9:00 AM school run, 5:30–7:30 PM family dinner',
      skill_goal: 'crochet',
      practice_sample_url: null,
      daily_plan_json: null,
      created_at: isoDaysAgo(2),
    },
    {
      id: PREVIEW_MAY_ID,
      name: 'May',
      role: 'worker',
      business_name: null,
      skills: ['crochet'],
      is_work_ready: true,
      experienced: true,
      daily_minutes: 45,
      busy_hours: '8:00–10:00 AM household chores',
      skill_goal: 'crochet',
      practice_sample_url: null,
      daily_plan_json: null,
      created_at: isoDaysAgo(40),
    },
    {
      id: PREVIEW_VENDOR_ID,
      name: 'Daw Aye',
      role: 'vendor',
      business_name: 'Mingalar Handmade',
      skills: [],
      is_work_ready: false,
      experienced: false,
      daily_minutes: 30,
      busy_hours: '',
      skill_goal: 'crochet',
      practice_sample_url: null,
      daily_plan_json: null,
      created_at: isoDaysAgo(60),
    },
    {
      id: PREVIEW_VENDOR_2_ID,
      name: 'Ko Min',
      role: 'vendor',
      business_name: 'Inya Craft Collective',
      skills: [],
      is_work_ready: false,
      experienced: false,
      daily_minutes: 30,
      busy_hours: '',
      skill_goal: 'crochet',
      practice_sample_url: null,
      daily_plan_json: null,
      created_at: isoDaysAgo(45),
    },
  ]

  const opportunities: Opportunity[] = [
    {
      id: '44444444-4444-4444-8444-444444444409',
      vendor_id: PREVIEW_VENDOR_ID,
      title: '8 Cotton Crochet Coasters',
      description: 'Make eight matching cream coasters, 10 cm across. Weave in the ends and photograph the full set.',
      skill_required: 'crochet',
      quantity: 8,
      pay_amount_mmk: 16000,
      daily_minutes_needed: 20,
      deadline_date: dateDaysFromNow(4),
      status: 'assigned',
      created_at: isoDaysAgo(3),
    },
    {
      id: '44444444-4444-4444-8444-444444444401',
      vendor_id: PREVIEW_VENDOR_ID,
      vendor_name: 'Mingalar Handmade',
      title: '20 Handmade Cotton Crochet Coasters',
      description:
        'Natural cotton 10cm coasters for our Yangon cafe retail shelf. Flat tension and tidy woven ends.',
      skill_required: 'crochet',
      quantity: 20,
      pay_amount_mmk: 36000,
      daily_minutes_needed: 30,
      deadline_date: dateDaysFromNow(7),
      status: 'open',
      created_at: isoDaysAgo(1),
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      vendor_id: PREVIEW_VENDOR_2_ID,
      vendor_name: 'Inya Craft Collective',
      title: '12 Pastel Crochet Cup Sleeves',
      description: 'Reusable cotton cup sleeves for takeaway iced coffee.',
      skill_required: 'crochet',
      quantity: 12,
      pay_amount_mmk: 24000,
      daily_minutes_needed: 20,
      deadline_date: dateDaysFromNow(10),
      status: 'open',
      created_at: isoDaysAgo(1),
    },
    {
      id: '44444444-4444-4444-8444-444444444405',
      vendor_id: PREVIEW_VENDOR_ID,
      title: '8 Crochet Market Bags',
      description: 'Use sage cotton yarn and reinforce both handles for everyday use.',
      skill_required: 'crochet',
      quantity: 8,
      pay_amount_mmk: 64000,
      daily_minutes_needed: 45,
      deadline_date: dateDaysFromNow(14),
      status: 'open',
      created_at: isoDaysAgo(1),
    },
    {
      id: '44444444-4444-4444-8444-444444444406',
      vendor_id: PREVIEW_VENDOR_2_ID,
      title: '16 Daisy Bookmarks',
      description: 'Crochet a white daisy with a yellow centre and a slim green stem for each bookmark.',
      skill_required: 'crochet',
      quantity: 16,
      pay_amount_mmk: 32000,
      daily_minutes_needed: 15,
      deadline_date: dateDaysFromNow(12),
      status: 'open',
      created_at: isoDaysAgo(1),
    },
    {
      id: '44444444-4444-4444-8444-444444444407',
      vendor_id: PREVIEW_VENDOR_ID,
      title: '6 Round Table Mats',
      description: 'Make three matching pairs in terracotta and cream with scalloped edges.',
      skill_required: 'crochet',
      quantity: 6,
      pay_amount_mmk: 42000,
      daily_minutes_needed: 30,
      deadline_date: dateDaysFromNow(9),
      status: 'open',
      created_at: isoDaysAgo(1),
    },
    {
      id: '44444444-4444-4444-8444-444444444408',
      vendor_id: PREVIEW_VENDOR_2_ID,
      title: '10 Striped Cup Sleeves',
      description: 'Alternate lilac and peach stripes to fit standard 12 oz takeaway cups.',
      skill_required: 'crochet',
      quantity: 10,
      pay_amount_mmk: 25000,
      daily_minutes_needed: 20,
      deadline_date: dateDaysFromNow(8),
      status: 'open',
      created_at: isoDaysAgo(1),
    },
    {
      id: '44444444-4444-4444-8444-444444444403',
      vendor_id: PREVIEW_VENDOR_ID,
      vendor_name: 'Mingalar Handmade',
      title: '15 Botanical Crochet Table Mats',
      description: 'Completed pilot order for seasonal craft showcase.',
      skill_required: 'crochet',
      quantity: 15,
      pay_amount_mmk: 45000,
      daily_minutes_needed: 30,
      deadline_date: dateDaysFromNow(-8),
      status: 'completed',
      created_at: isoDaysAgo(25),
    },
    {
      id: '44444444-4444-4444-8444-444444444404',
      vendor_id: PREVIEW_VENDOR_2_ID,
      vendor_name: 'Inya Craft Collective',
      title: '10 Organic Crochet Teapot Warmers',
      description: 'Completed boutique gift batch.',
      skill_required: 'crochet',
      quantity: 10,
      pay_amount_mmk: 32000,
      daily_minutes_needed: 30,
      deadline_date: dateDaysFromNow(-38),
      status: 'completed',
      created_at: isoDaysAgo(52),
    },
  ]

  const applications: Application[] = [
    {
      id: '55555555-5555-4555-8555-555555555509',
      opportunity_id: '44444444-4444-4444-8444-444444444409',
      worker_id: PREVIEW_WORKER_ID,
      status: 'assigned',
      submission_image_url: null,
      submission_notes: null,
      created_at: isoDaysAgo(2),
      updated_at: isoDaysAgo(1),
    },
    {
      id: '55555555-5555-4555-8555-555555555501',
      opportunity_id: '44444444-4444-4444-8444-444444444403',
      worker_id: PREVIEW_MAY_ID,
      status: 'paid',
      submission_image_url: null,
      submission_notes: 'All 15 table mats blocked flat and packed in pairs.',
      created_at: isoDaysAgo(24),
      updated_at: isoDaysAgo(18),
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      opportunity_id: '44444444-4444-4444-8444-444444444404',
      worker_id: PREVIEW_MAY_ID,
      status: 'paid',
      submission_image_url: null,
      submission_notes: 'Completed 10 teapot warmers with reinforced borders.',
      created_at: isoDaysAgo(50),
      updated_at: isoDaysAgo(42),
    },
  ]

  const posts: CirclePost[] = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      author_id: PREVIEW_MAY_ID,
      author_name: 'May',
      tag: 'Tips',
      content:
        'Taking a quick daylight photo of my first swatch helped me spot uneven edge tension before starting a full coaster batch.',
      image_url: null,
      likes_count: 7,
      created_at: isoDaysAgo(3),
    },
    {
      id: '66666666-6666-4666-8666-666666666602',
      author_id: PREVIEW_MAY_ID,
      author_name: 'May',
      tag: 'Wins',
      content:
        'Finished my 15 botanical table mats during afternoon nap hours — 45,000 MMK earned from home!',
      image_url: null,
      likes_count: 14,
      created_at: isoDaysAgo(1),
    },
  ]

  return {
    profiles,
    modules: SEED_LEARNING_MODULES,
    progress: [],
    opportunities,
    applications,
    posts,
  }
}

export function computeImpactReport(
  profiles: Profile[],
  opportunities: Opportunity[],
  applications: Application[]
): ImpactReportData {
  const profileMap = new Map(profiles.map((p) => [p.id, p]))
  const oppMap = new Map(opportunities.map((o) => [o.id, o]))

  const workReadyWorkers = profiles.filter(
    (p) => p.role === 'worker' && p.is_work_ready
  )
  const paidApps = applications.filter((a) => a.status === 'paid')

  const totalCompensation = paidApps.reduce((sum, app) => {
    const opp = oppMap.get(app.opportunity_id)
    return sum + (opp?.pay_amount_mmk ?? 0)
  }, 0)

  const vendorTotals = new Map<
    string,
    {
      vendor_id: string
      vendor_name: string
      completed_opportunities: number
      workers: Set<string>
      total_paid_mmk: number
    }
  >()

  const monthlyMap = new Map<
    string,
    {
      sortKey: string
      month: string
      compensation_mmk: number
      completed_opportunities: number
    }
  >()

  for (const app of paidApps) {
    const opp = oppMap.get(app.opportunity_id)
    if (!opp) continue

    const vendorProfile = profileMap.get(opp.vendor_id)
    const vendorName =
      vendorProfile?.business_name || vendorProfile?.name || opp.vendor_name || 'Vendor'

    const existingVendor = vendorTotals.get(opp.vendor_id) ?? {
      vendor_id: opp.vendor_id,
      vendor_name: vendorName,
      completed_opportunities: 0,
      workers: new Set<string>(),
      total_paid_mmk: 0,
    }
    existingVendor.completed_opportunities += 1
    existingVendor.workers.add(app.worker_id)
    existingVendor.total_paid_mmk += opp.pay_amount_mmk
    vendorTotals.set(opp.vendor_id, existingVendor)

    const d = new Date(app.updated_at || app.created_at)
    const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const monthLabel = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      year: '2-digit',
    }).format(d)

    const existingMonth = monthlyMap.get(sortKey) ?? {
      sortKey,
      month: monthLabel,
      compensation_mmk: 0,
      completed_opportunities: 0,
    }
    existingMonth.compensation_mmk += opp.pay_amount_mmk
    existingMonth.completed_opportunities += 1
    monthlyMap.set(sortKey, existingMonth)
  }

  const skillCounts = new Map<string, number>()
  for (const worker of workReadyWorkers) {
    for (const skill of worker.skills) {
      const normalized = skill.charAt(0).toUpperCase() + skill.slice(1).toLowerCase()
      skillCounts.set(normalized, (skillCounts.get(normalized) ?? 0) + 1)
    }
  }
  if (skillCounts.size === 0) {
    skillCounts.set('Crochet', 0)
  }

  const vendorIdsWithOpportunities = new Set(opportunities.map((o) => o.vendor_id))

  return {
    work_ready_workers: workReadyWorkers.length,
    completed_opportunities: paidApps.length,
    total_compensation_mmk: totalCompensation,
    active_vendors: vendorIdsWithOpportunities.size,
    vendor_breakdown: Array.from(vendorTotals.values())
      .map((v) => ({
        vendor_id: v.vendor_id,
        vendor_name: v.vendor_name,
        completed_opportunities: v.completed_opportunities,
        workers_supported: v.workers.size,
        total_paid_mmk: v.total_paid_mmk,
      }))
      .sort((a, b) => b.total_paid_mmk - a.total_paid_mmk),
    monthly_series: Array.from(monthlyMap.values())
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
      .map(({ month, compensation_mmk, completed_opportunities }) => ({
        month,
        compensation_mmk,
        completed_opportunities,
      })),
    skill_breakdown: Array.from(skillCounts.entries()).map(([skill, ready_count]) => ({
      skill,
      ready_count,
    })),
  }
}
