import { addMissingCraftDemoJobs } from './demo-craft-jobs'
import { addDemoMaterialDetails } from './demo-materials'
import { legacyCrochetProducts, productCategories, deadlineIn } from '@/lib/domain/products'
import { craftModules } from './craft-catalog'
import type {
  Application,
  CirclePost,
  HouseholdItem,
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

export const SEED_LEARNING_MODULES = craftModules

export interface PreviewDataset {
  demoProfileVersion?: number
  craftJobsVersion?: number
  demoMaterialsVersion?: number
  connectedVersion?: number
  selectedWorker?: string
  selectedVendor?: string
  profiles: Profile[]
  modules: LearningModule[]
  progress: WorkerModuleProgress[]
  opportunities: Opportunity[]
  applications: Application[]
  posts: CirclePost[]
  householdItems: HouseholdItem[]
}

// Illustrative orders only. Never used by the Supabase seeder.
const sampleTerms: [
  number,
  number,
  number,
  number,
  'vendor' | 'worker',
  'vendor_pickup' | 'worker_delivery',
  string,
][] = [
  [
    30,
    90000,
    7,
    30,
    'vendor',
    'vendor_pickup',
    'Make matching 10 cm cotton coasters with flat edges.',
  ],
  [
    20,
    50000,
    5,
    30,
    'vendor',
    'worker_delivery',
    'Make small star charms with reinforced key rings.',
  ],
  [
    15,
    60000,
    5,
    30,
    'worker',
    'vendor_pickup',
    'Crochet five flowers in each of three pastel shades.',
  ],
  [
    5,
    100000,
    14,
    60,
    'vendor',
    'vendor_pickup',
    'Use sturdy cotton and double-stitch the handles.',
  ],
  [
    12,
    48000,
    7,
    20,
    'worker',
    'worker_delivery',
    'Make soft stretch headbands in two sizes.',
  ],
  [
    10,
    60000,
    10,
    30,
    'vendor',
    'worker_delivery',
    'Make 9 × 17 cm phone pouches with a loop closure.',
  ],
  [
    20,
    50000,
    7,
    30,
    'vendor',
    'vendor_pickup',
    'Use ribbed stitches for reusable café cup sleeves.',
  ],
  [
    8,
    80000,
    14,
    45,
    'worker',
    'vendor_pickup',
    'Make two sets of four round 30 cm table mats.',
  ],
  [
    25,
    50000,
    7,
    20,
    'vendor',
    'worker_delivery',
    'Cover elastic bands fully with soft ruffled stitches.',
  ],
  [
    5,
    75000,
    14,
    45,
    'vendor',
    'vendor_pickup',
    'Make five stuffed bears with embroidered faces.',
  ],
]

export function previewProducts(): Opportunity[] {
  return sampleTerms.map(
    (
      [
        quantity,
        pay_amount_mmk,
        days,
        daily_minutes_needed,
        material_provider,
        delivery_method,
        description,
      ],
      i
    ) => ({
      id: '44444444-4444-4444-8444-55555555' + String(i + 1).padStart(4, '0'),
      vendor_id: i % 2 ? PREVIEW_VENDOR_2_ID : PREVIEW_VENDOR_ID,
      title: legacyCrochetProducts[i],
      skill_required: 'crochet',
      description,
      quantity,
      pay_amount_mmk,
      daily_minutes_needed,
      material_provider,
      delivery_method,
      deadline_date: deadlineIn(days),
      status: 'open',
      created_at: new Date().toISOString(),
    })
  )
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
      name: 'သီရိ',
      role: 'worker',
      business_name: null,
      skills: [],
      is_work_ready: false,
      experienced: false,
      daily_minutes: 30,
      busy_hours: 'မနက် ၇:၀၀–၉:၀၀ ကျောင်းပို့ချိန်၊ ညနေ ၅:၃၀–၇:၃၀ မိသားစုညစာချက်ချိန်',
      skill_goal: 'crochet',
      location: 'Yangon',
      work_mode: 'remote',
      practice_sample_url: null,
      daily_plan_json: null,
      created_at: isoDaysAgo(2),
    },
    {
      id: PREVIEW_MAY_ID,
      name: 'မေ',
      role: 'worker',
      business_name: null,
      skills: ['crochet'],
      is_work_ready: true,
      experienced: true,
      daily_minutes: 45,
      busy_hours: 'မနက် ၈:၀၀–၁၀:၀၀ အိမ်မှုကိစ္စချိန်',
      skill_goal: 'crochet',
      location: 'Mandalay',
      work_mode: 'remote',
      practice_sample_url: null,
      daily_plan_json: null,
      created_at: isoDaysAgo(40),
    },
    {
      id: PREVIEW_VENDOR_ID,
      name: 'ဒေါ်အေး',
      role: 'vendor',
      business_name: 'မင်္ဂလာ လက်မှုလုပ်ငန်း',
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
      name: 'ကိုမင်း',
      role: 'vendor',
      business_name: 'အင်းယား လက်မှုစုပေါင်းအဖွဲ့',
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
      vendor_name: 'မင်္ဂလာ လက်မှုလုပ်ငန်း',
      title: 'ချည်သား ဇာထိုးခွက်အောက်ခံ ၂၀ ခု',
      description:
        'ရန်ကုန် ကော်ဖီဆိုင်အတွက် သဘာဝချည်သား ၁၀ စင်တီမီတာ ခွက်အောက်ခံများ။ ညီညာပြားချပ်ပြီး ချည်စသေသပ်ရမည်။',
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
      vendor_name: 'အင်းယား လက်မှုစုပေါင်းအဖွဲ့',
      title: 'အရောင်နု ဇာထိုးကော်ဖီခွက်စွပ် ၁၂ ခု',
      description: 'ကော်ဖီအေးခွက်များအတွက် ပြန်သုံးနိုင်သော ချည်သားခွက်စွပ်များ။',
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
      vendor_name: 'မင်္ဂလာ လက်မှုလုပ်ငန်း',
      title: 'ပန်းပုံဖော် ဇာထိုးစားပွဲခင်း ၁၅ ခု',
      description: 'ရာသီအလိုက် လက်မှုပြပွဲအတွက် ပြီးမြောက်ပြီး အော်ဒါ။',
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
      vendor_name: 'အင်းယား လက်မှုစုပေါင်းအဖွဲ့',
      title: 'သဘာဝချည်သား လက်ဖက်ရည်အိုးစွပ် ၁၀ ခု',
      description: 'လက်ဆောင်ပစ္စည်းဆိုင်အတွက် ပြီးမြောက်ပြီး အသုတ်။',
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
      submission_notes: 'စားပွဲခင်း ၁၅ ခုလုံး ပြားချပ်သေသပ်စွာ အချောသတ်ပြီး နှစ်ခုတစ်တွဲ ထုပ်ပိုးပြီးပါပြီ။',
      created_at: isoDaysAgo(24),
      updated_at: isoDaysAgo(18),
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      opportunity_id: '44444444-4444-4444-8444-444444444404',
      worker_id: PREVIEW_MAY_ID,
      status: 'paid',
      submission_image_url: null,
      submission_notes: 'အနားကွပ်ခိုင်ခံ့သော လက်ဖက်ရည်အိုးစွပ် ၁၀ ခုလုံး ပြီးစီးပါပြီ။',
      created_at: isoDaysAgo(50),
      updated_at: isoDaysAgo(42),
    },
  ]

  const posts: CirclePost[] = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      author_id: PREVIEW_MAY_ID,
      author_name: 'မေ',
      community_id: 'c1111111-1111-4111-8111-111111111101',
      community_slug: 'crochet',
      community_name_my: 'ဇာထိုးပညာ',
      title: 'ပထမဆုံး နမူနာကွက်ကို နေ့အလင်းရောင်မှာ ဓာတ်ပုံရိုက်စစ်ဆေးနည်း',
      tag: 'Tips',
      content:
        'ပထမဆုံး နမူနာကွက်ကို နေ့အလင်းရောင်မှာ ဓာတ်ပုံရိုက်ကြည့်လိုက်တာက အနားစောင်းမညီတာကို စောစောသိစေပြီး ခွက်အောက်ခံအသုတ်လိုက်ထိုးတဲ့အခါ အရမ်းအထောက်အကူဖြစ်ပါတယ်။',
      image_url: null,
      likes_count: 7,
      comments_count: 0,
      created_at: isoDaysAgo(3),
    },
    {
      id: '66666666-6666-4666-8666-666666666602',
      author_id: PREVIEW_MAY_ID,
      author_name: 'မေ',
      community_id: 'c1111111-1111-4111-8111-111111111101',
      community_slug: 'crochet',
      community_name_my: 'ဇာထိုးပညာ',
      title: 'နေ့လယ် ကလေးအိပ်ချိန်မှာ ထိုးရင်း ၄၅,၀၀၀ ကျပ် ရရှိခဲ့ပါပြီ',
      tag: 'Wins',
      content:
        'နေ့လယ် ကလေးအိပ်ချိန်လေးတွေမှာ ထိုးရင်း ပန်းပုံဖော်စားပွဲခင်း ၁၅ ခု ပြီးသွားလို့ အိမ်မှာနေရင်း ၄၅,၀၀၀ ကျပ် ရရှိခဲ့ပါပြီ။',
      image_url: null,
      likes_count: 14,
      comments_count: 0,
      created_at: isoDaysAgo(1),
    },
  ]

  const householdItems: HouseholdItem[] = [
    {
      id: '77777777-7777-4777-8777-777777777701',
      worker_id: PREVIEW_WORKER_ID,
      title: 'မနက်စာပြင်ဆင်ခြင်းနှင့် ကလေးကျောင်းပို့ခြင်း',
      category: 'family',
      time_window: 'မနက် ၇:၀၀–၉:၀၀',
      estimated_minutes: 60,
      done: true,
      notes: 'မနက်ပိုင်း ပုံမှန်တာဝန်',
      created_at: isoDaysAgo(1),
      updated_at: isoDaysAgo(1),
    },
    {
      id: '77777777-7777-4777-8777-777777777702',
      worker_id: PREVIEW_WORKER_ID,
      title: 'ညနေစာ ကြက်သားဟင်းနှင့် ဟင်းရွက်ကြော် ချက်ပြုတ်ရန်',
      category: 'meal',
      time_window: 'ညနေ ၅:၃၀–၆:၃၀',
      estimated_minutes: 45,
      done: false,
      notes: '',
      created_at: isoDaysAgo(1),
      updated_at: isoDaysAgo(1),
    },
    {
      id: '77777777-7777-4777-8777-777777777703',
      worker_id: PREVIEW_WORKER_ID,
      title: 'ဈေးဝယ်စာရင်း — ကြက်သွန်နီ၊ ခရမ်းချဉ်သီး၊ ဆန်',
      category: 'grocery',
      time_window: 'မနက် ၉:၁၅–၉:၄၅',
      estimated_minutes: 25,
      done: false,
      notes: '',
      created_at: isoDaysAgo(1),
      updated_at: isoDaysAgo(1),
    },
  ]

  return connectPreview({
    profiles,
    modules: SEED_LEARNING_MODULES,
    progress: [],
    opportunities,
    applications,
    posts,
    householdItems,
  })
}

// Fixed IDs let existing preview tabs upgrade once without replaying decisions.
const workers: [string, number, string][] = [
  [
    'May Thiri',
    45,
    'I make flat cotton coasters with neat borders and consistent sizing.',
  ],
  [
    'Su Mon',
    60,
    'I work in small batches of matching hair accessories and homeware.',
  ],
  [
    'Hnin Wai',
    90,
    'I enjoy detailed motifs, reinforced key rings and patterned table linens.',
  ],
  [
    'Ei Phyu',
    30,
    'I crochet miniature animals with hand-embroidered features.',
  ],
  [
    'Khin Yadanar',
    60,
    'I make layered flowers and coordinate colours for gift sets.',
  ],
  [
    'Thandar Win',
    45,
    'I specialise in dense cotton bags and reinforced handles.',
  ],
  [
    'Nwe Ni',
    90,
    'I make ribbed headbands and matching sets of cotton coasters.',
  ],
  ['Aye Chan', 60, 'I crochet fitted phone cases and soft fabric accessories.'],
]

export function connectPreview(data: PreviewDataset): PreviewDataset {
  if (!data.householdItems) {
    data.householdItems = []
  }
  if (data.connectedVersion) return upgradeCraftJobs(seedSubmissionPhotos(data))
  const ago = (days: number) =>
    new Date(Date.now() - days * 86400000).toISOString()
  const people = workers.map(
    ([name, daily_minutes, previewBio], index): Profile => ({
      id: '22222222-2222-4222-8222-22222222221' + index,
      name,
      daily_minutes,
      previewBio,
      role: 'worker',
      business_name: null,
      skills: ['crochet'],
      is_work_ready: true,
      experienced: false,
      skill_goal: 'crochet',
      busy_hours: '',
      practice_sample_url: null,
      daily_plan_json: null,
      created_at: ago(65 + index),
    })
  )
  data.profiles.push(...people)
  const thiri = data.profiles.find((p) => p.id === PREVIEW_WORKER_ID)!
  // Keep saved onboarding answers and existing learning progress intact.
  if (
    !thiri.daily_plan_json &&
    !data.progress.some((p) => p.worker_id === thiri.id)
  ) {
    thiri.skills = Array.from(new Set([...thiri.skills, 'crochet']))
    thiri.is_work_ready = true
    thiri.created_at = ago(55)
    people.push(thiri)
  }
  for (const person of people) {
    data.modules
      .filter((m) => m.skill === 'crochet')
      .forEach((m) =>
        data.progress.push({
          worker_id: person.id,
          module_id: m.id,
          completed: true,
          completed_at: ago(48 - m.order_index),
          practice_sample_url: null,
        })
      )
  }

  const products = previewProducts().map((product, index) => {
    const existing = data.opportunities.find((o) => o.id === product.id)
    // Never move an existing application to a different vendor or reopen assigned work.
    const occupied =
      existing &&
      (existing.status !== 'open' ||
        data.applications.some((a) => a.opportunity_id === existing.id))
    const row: Opportunity = {
      ...product,
      vendor_id: PREVIEW_VENDOR_ID,
      daily_minutes_needed:
        index === 3 ? 45 : index === 9 ? 30 : product.daily_minutes_needed,
      created_at: ago(index === 7 || index === 9 ? 12 : 4),
    }
    if (existing && !occupied) Object.assign(existing, row)
    else {
      if (occupied) row.id = row.id.replace('55555555', '66666666')
      data.opportunities.push(row)
    }
    return existing && !occupied ? existing : row
  })

  function order(
    index: number,
    key: number,
    title: string,
    days: number,
    vendor = PREVIEW_VENDOR_ID
  ) {
    const row: Opportunity = {
      ...products[index],
      id: '44444444-4444-4444-8444-77777777770' + key,
      title,
      vendor_id: vendor,
      created_at: ago(14 - days),
      deadline_date: deadlineIn(days),
    }
    data.opportunities.push(row)
    return row
  }
  function apply(
    worker: Profile,
    opportunity: Opportunity,
    status: Application['status'],
    days: number,
    notes: string | null = null
  ) {
    if (status === 'paid') opportunity.status = 'completed'
    if (status === 'assigned' || status === 'submitted')
      opportunity.status = 'assigned'
    data.applications.push({
      id:
        '55555555-5555-4555-8555-77777777' +
        String(++sequence).padStart(4, '0'),
      worker_id: worker.id,
      opportunity_id: opportunity.id,
      status,
      submission_notes: notes,
      submission_image_url: null,
      created_at: ago(
        days +
          (status === 'applied'
            ? 0
            : status === 'paid'
              ? 9
              : status === 'submitted'
                ? 6
                : 1)
      ),
      updated_at: ago(days),
    })
  }
  let sequence = 0
  const [may, su, hnin, ei, khin, thandar, nwe, aye] = people
  apply(may, products[0], 'applied', 1)
  apply(su, products[0], 'applied', 2)
  apply(hnin, products[1], 'applied', 1)
  apply(ei, products[1], 'not_selected', 2)
  apply(khin, products[2], 'assigned', 1)
  apply(thandar, products[3], 'assigned', 2)
  apply(nwe, products[4], 'applied', 1)
  apply(aye, products[5], 'applied', 2)
  apply(may, products[6], 'not_selected', 1)
  apply(su, products[8], 'applied', 1)
  apply(
    hnin,
    products[7],
    'submitted',
    1,
    'Eight 30 cm mats blocked flat and bundled in two sets of four.'
  )
  apply(
    ei,
    products[9],
    'submitted',
    2,
    'All five bears finished with embroidered faces. Seams checked and ends secured.'
  )
  apply(
    nwe,
    order(0, 1, 'Crochet Coasters — Previous Order', -15),
    'paid',
    16,
    'Thirty cotton coasters packed in sets of six.'
  )
  apply(
    aye,
    order(8, 2, 'Crochet Scrunchies — Previous Order', -28),
    'paid',
    29,
    'Packed 25 scrunchies in five matching colours.'
  )

  // Existing demo worker also has a history with the second vendor.
  if (
    thiri.is_work_ready &&
    thiri.skills.includes('crochet') &&
    thiri.daily_minutes >= 30
  ) {
    apply(
      thiri,
      order(
        4,
        3,
        'Cotton Headbands for the Weekend Market',
        7,
        PREVIEW_VENDOR_2_ID
      ),
      'assigned',
      2
    )
    apply(
      thiri,
      order(6, 4, 'Reusable Café Cup Sleeves', 3, PREVIEW_VENDOR_2_ID),
      'submitted',
      1,
      'Twenty sleeves finished and checked against the sample cup.'
    )
    apply(
      thiri,
      order(1, 5, 'Star Keychains — Previous Order', -10, PREVIEW_VENDOR_2_ID),
      'paid',
      11,
      'All twenty rings attached and checked.'
    )
  }
  return seedSubmissionPhotos(data)
}

function seedSubmissionPhotos(data: PreviewDataset) {
  if (data.connectedVersion === 3) return data
  if (data.connectedVersion === 2) return addHandmadeOrders(data)
  const examples = [
    [
      '0005',
      'flowers',
      'All 15 crochet flowers have been completed in three pastel colours. Each flower has been checked for consistent size and stitching.',
    ],
    [
      '0006',
      'tote-bags',
      'All five crochet tote bags are completed. Handles, stitching, and bag dimensions have been checked.',
    ],
    [
      '0013',
      'coasters',
      'All 30 crochet coasters have been completed, counted, and inspected for quality.',
    ],
  ]
  for (const [suffix, product, notes] of examples) {
    const app = data.applications.find(
      (a) => a.id === '55555555-5555-4555-8555-77777777' + suffix
    )
    if (!app || app.submission_image_url) continue
    const historical = product === 'coasters'
    if (
      historical
        ? app.status !== 'paid' ||
          app.submission_notes !==
            'Thirty cotton coasters packed in sets of six.'
        : app.status !== 'assigned' || app.submission_notes
    )
      continue
    if (!historical) {
      app.status = 'submitted'
      app.updated_at = new Date().toISOString()
    }
    app.submitted_at = historical
      ? new Date(Date.parse(app.updated_at) - 86400000).toISOString()
      : app.updated_at
    app.submission_image_url = '/demo/submissions/crochet-' + product + '.webp'
    app.submission_notes = notes
  }
  // The previous examples contained notes alone. Let those workers supply real photos.
  for (const app of data.applications) {
    if (
      app.status === 'submitted' &&
      !app.submission_image_url &&
      /^55555555-5555-4555-8555-7777777700(11|12|16)$/.test(app.id) &&
      [
        'Eight 30 cm mats blocked flat and bundled in two sets of four.',
        'All five bears finished with embroidered faces. Seams checked and ends secured.',
        'Twenty sleeves finished and checked against the sample cup.',
      ].includes(app.submission_notes ?? '')
    ) {
      app.status = 'assigned'
      app.submission_notes = null
    }
  }
  return upgradeCraftJobs(addHandmadeOrders(data))
}

function upgradeCraftJobs(data: PreviewDataset) {
  if (data.craftJobsVersion !== 2) {
    data.opportunities = addMissingCraftDemoJobs(data.opportunities, PREVIEW_VENDOR_ID)
    data.craftJobsVersion = 2
  }
  if (data.demoMaterialsVersion !== 2) {
    data.opportunities = addDemoMaterialDetails(data.opportunities, new Set(data.applications.map(a => a.opportunity_id)))
    data.demoMaterialsVersion = 2
  }
  return data
}

function addHandmadeOrders(data: PreviewDataset) {
  // Illustrative total MMK amounts for Local Preview only.
  const orders: [string, number, number, number, number, string][] = [
    ['beadwork/beaded-bracelets', 12, 48000, 7, 30, 'အပြာနှင့် အဖြူ ပုတီးစေ့များဖြင့် ၁၇ စင်တီမီတာ လက်ကောက်များ ပြုလုပ်ပါ။'],
    ['garment-sewing/simple-pyjama-sets', 4, 100000, 14, 60, 'ချည်သားဖြင့် M နှင့် L အရွယ် နှစ်စုံစီ ချုပ်ပေးပါ။'],
    ['embroidery/name-embroidery', 15, 45000, 7, 30, 'ပဝါတစ်ထည်စီတွင် အမည်ကို အပြာရောင်ချည်ဖြင့် ထိုးပါ။'],
    ['crochet/crochet-bags', 5, 100000, 14, 45, 'ချည်သားအိတ်များကို လက်ကိုင်နှစ်ဖက် ခိုင်ခံ့စွာ ဇာထိုးပါ။'],
    ['paper-crafts/greeting-cards', 30, 45000, 6, 30, 'A6 အရွယ် နှုတ်ခွန်းဆက်ကတ်များတွင် ပန်းပုံကပ်ပြီး စာအိတ်ထည့်ပါ။'],
    ['knitting/scarves', 6, 120000, 18, 60, 'အရှည် ၁၅၀ စင်တီမီတာရှိ လည်စည်းပဝါများကို မီးခိုးရောင်နှင့် အညိုရောင် သုံးထည်စီ ထိုးပါ။'],
    ['resin-art/bookmarks', 20, 60000, 8, 30, 'ပန်းခြောက်များ ထည့်သွင်းပြီး အနားများ ချောမွေ့အောင် ပြုလုပ်ပါ။'],
    ['candle-making/scented-candles', 12, 72000, 10, 45, 'ဖန်ခွက်တစ်ခုစီတွင် ၁၀၀ ဂရမ်စီ ထည့်ပြီး စံပယ်ရနံ့ အသုံးပြုပါ။'],
    ['sequin-embroidery/sequin-flowers', 10, 80000, 12, 45, 'ရွှေရောင် အပြားငယ်များဖြင့် ငါးပွင့်ပါ ပန်းပုံစံ တူညီစွာ ထိုးပါ။'],
    ['needle-felting/felt-animals', 8, 96000, 14, 45, 'အမြင့် ၈ စင်တီမီတာရှိ ယုန်နှင့် ကြောင်ရုပ် လေးရုပ်စီ ပြုလုပ်ပါ။'],
  ]
  orders.forEach(([productId, quantity, pay_amount_mmk, days, daily_minutes_needed, description], i) => {
    const id = '44444444-4444-4444-8444-88888888888' + i
    if (data.opportunities.some(o => o.id === id)) return
    const category = productCategories.find(c => c.products.some(p => p.id === productId))
    const product = category?.products.find(item => item.id === productId)
    if (!category || !product) throw new Error('Unknown preview product: ' + productId)
    data.opportunities.push({
      id, vendor_id: i % 2 ? PREVIEW_VENDOR_2_ID : PREVIEW_VENDOR_ID,
      skill_required: category.key, title: product.en, description, quantity,
      pay_amount_mmk, daily_minutes_needed, deadline_date: deadlineIn(days),
      material_provider: i % 3 ? 'vendor' : 'worker',
      delivery_method: i % 2 ? 'worker_delivery' : 'vendor_pickup',
      status: 'open', created_at: new Date().toISOString(),
    })
  })
  data.connectedVersion = 3
  return data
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
      vendorProfile?.business_name ||
      vendorProfile?.name ||
      opp.vendor_name ||
      'Vendor'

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
      const normalized =
        skill.charAt(0).toUpperCase() + skill.slice(1).toLowerCase()
      skillCounts.set(normalized, (skillCounts.get(normalized) ?? 0) + 1)
    }
  }
  if (skillCounts.size === 0) {
    skillCounts.set('Crochet', 0)
  }

  const vendorIdsWithOpportunities = new Set(
    opportunities.map((o) => o.vendor_id)
  )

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
    skill_breakdown: Array.from(skillCounts.entries()).map(
      ([skill, ready_count]) => ({
        skill,
        ready_count,
      })
    ),
  }
}

// Add the example profile history to an older preview session without replacing edits.
export function upgradePreviewProfileExamples(previous: PreviewDataset): PreviewDataset {
  if (previous.demoProfileVersion === 1) return previous
  const seed = createInitialPreviewDataset()
  const jobIds = new Set(['44444444-4444-4444-8444-444444444405','44444444-4444-4444-8444-444444444406'])
  const worker = previous.profiles.find(p => p.id === PREVIEW_WORKER_ID)
  const addSkills = worker && !worker.skills.length && !previous.progress.some(p => p.worker_id === PREVIEW_WORKER_ID)
  return {
    ...previous, demoProfileVersion: 1,
    profiles: previous.profiles.map(p => p.id === PREVIEW_WORKER_ID && addSkills
      ? { ...p, skills: ['crochet','embroidery'], is_work_ready: true } : p),
    progress: addSkills ? [...previous.progress, ...seed.progress] : previous.progress,
    opportunities: [...previous.opportunities, ...seed.opportunities.filter(o => jobIds.has(o.id) && !previous.opportunities.some(p => p.id === o.id))],
    applications: [...previous.applications, ...seed.applications.filter(a => jobIds.has(a.opportunity_id) && !previous.applications.some(p => p.id === a.id))],
  }
}
