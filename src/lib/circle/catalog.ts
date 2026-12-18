import type { CircleTag, Community } from '../../types/domain.ts'

export interface FlairMeta {
  tag: CircleTag
  labelMy: string
  labelEn: string
  badgeVariant: 'default' | 'success' | 'warning' | 'neutral' | 'dark'
}

export const CIRCLE_FLAIRS: FlairMeta[] = [
  { tag: 'Tips', labelMy: 'အကြံပြုချက်', labelEn: 'Tips', badgeVariant: 'default' },
  { tag: 'Wins', labelMy: 'အောင်မြင်မှု', labelEn: 'Wins', badgeVariant: 'success' },
  { tag: 'Question', labelMy: 'မေးခွန်း', labelEn: 'Question', badgeVariant: 'dark' },
  { tag: 'Progress', labelMy: 'တိုးတက်မှု', labelEn: 'Progress', badgeVariant: 'neutral' },
  { tag: 'Support', labelMy: 'အားပေးကူညီမှု', labelEn: 'Support', badgeVariant: 'warning' },
]

export const FLAIR_BY_TAG: Record<CircleTag, FlairMeta> = Object.fromEntries(
  CIRCLE_FLAIRS.map((item) => [item.tag, item])
) as Record<CircleTag, FlairMeta>

export const DEFAULT_COMMUNITIES: Community[] = [
  {
    id: 'c1111111-1111-4111-8111-111111111101',
    slug: 'crochet',
    name_en: 'Crochet',
    name_my: 'ဇာထိုးပညာ',
    description_my: 'ချည်သားဇာထိုးနည်းစနစ်များ၊ လက်ရာနမူနာများနှင့် အိမ်တွင်းအော်ဒါအတွေ့အကြုံများ မျှဝေရာနေရာ။',
    skill_slug: 'crochet',
    category: 'craft',
    accent_color: '#8c5e2a',
    icon_name: 'scissors',
    sort_order: 1,
  },
  {
    id: 'c1111111-1111-4111-8111-111111111102',
    slug: 'tatting',
    name_en: 'Tatting',
    name_my: 'တက်တင်း ဇာထိုး',
    description_my: 'တက်တင်းဇာထိုး လက်ရာနုနယ်မှုများ၊ ချည်ချိတ်နည်းနှင့် ပုံစံသစ်များ ဆွေးနွေးရာနေရာ။',
    skill_slug: 'tatting',
    category: 'craft',
    accent_color: '#86634e',
    icon_name: 'sparkles',
    sort_order: 2,
  },
  {
    id: 'c1111111-1111-4111-8111-111111111103',
    slug: 'needle-felting',
    name_en: 'Needle Felting',
    name_my: 'သိုးမွှေးအပ်ထိုး',
    description_my: 'သိုးမွှေးအပ်ထိုး အရုပ်ငယ်များနှင့် ပုံဖော်နည်းအကြံဉာဏ်များ ဖလှယ်ရာနေရာ။',
    skill_slug: 'needle felting',
    category: 'craft',
    accent_color: '#c99e52',
    icon_name: 'heart',
    sort_order: 3,
  },
  {
    id: 'c1111111-1111-4111-8111-111111111104',
    slug: 'pipe-cleaner-crafts',
    name_en: 'Pipe Cleaner Crafts',
    name_my: 'ပိုက်သန့်စင်တံ လက်မှု',
    description_my: 'ပိုက်သန့်စင်တံ ပန်းပွင့်နှင့် အလှဆင်လက်မှုပညာများ အတူတကွ လေ့ကျင့်ရာနေရာ။',
    skill_slug: 'pipe cleaner crafts',
    category: 'craft',
    accent_color: '#967b68',
    icon_name: 'flower',
    sort_order: 4,
  },
  {
    id: 'c1111111-1111-4111-8111-111111111105',
    slug: 'embroidery',
    name_en: 'Embroidery',
    name_my: 'ပန်းထိုးပညာ',
    description_my: 'ပန်းထိုးချုပ်ရိုးနည်းများ၊ အရောင်စပ်နည်းနှင့် အထည်ပေါ်ပုံဖော်နည်းများ မျှဝေရာနေရာ။',
    skill_slug: 'embroidery',
    category: 'craft',
    accent_color: '#755744',
    icon_name: 'palette',
    sort_order: 5,
  },
  {
    id: 'c1111111-1111-4111-8111-111111111106',
    slug: 'flower-boutique',
    name_en: 'Flower Boutique',
    name_my: 'ပန်းစည်းပြုလုပ်ခြင်း',
    description_my: 'ပန်းစည်းထုပ်ပိုးနည်း၊ အရောင်ရွေးချယ်မှုနှင့် လက်ဆောင်ပန်းစည်းဖန်တီးမှုများ မျှဝေရာနေရာ။',
    skill_slug: 'flower boutique',
    category: 'craft',
    accent_color: '#3e2a1e',
    icon_name: 'flower2',
    sort_order: 6,
  },
  {
    id: 'c1111111-1111-4111-8111-111111111107',
    slug: 'caregiving-balance',
    name_en: 'Caregiving & Time Balance',
    name_my: 'မိသားစုနှင့် အချိန်စီမံခန့်ခွဲမှု',
    description_my: 'မိသားစုတာဝန်များနှင့် လေ့လာချိန်၊ အလုပ်ချိန်ကို ဟန်ချက်ညီအောင် ညှိယူနည်းများ မျှဝေရာနေရာ။',
    skill_slug: null,
    category: 'life',
    accent_color: '#8c5e2a',
    icon_name: 'clock',
    sort_order: 7,
  },
  {
    id: 'c1111111-1111-4111-8111-111111111108',
    slug: 'first-opportunity',
    name_en: 'First Opportunity & Pricing',
    name_my: 'ပထမဆုံး အလုပ်နှင့် ဈေးနှုန်း',
    description_my: 'ပထမဆုံး အလုပ်လျှောက်ထားနည်း၊ လက်ရာအရည်အသွေးထိန်းသိမ်းမှုနှင့် MMK ဝင်ငွေအတွေ့အကြုံများ။',
    skill_slug: null,
    category: 'life',
    accent_color: '#86634e',
    icon_name: 'briefcase',
    sort_order: 8,
  },
  {
    id: 'c1111111-1111-4111-8111-111111111109',
    slug: 'general-lounge',
    name_en: 'General Lounge',
    name_my: 'အထွေထွေ စကားဝိုင်း',
    description_my: 'လုပ်သားအချင်းချင်း နှုတ်ဆက်စကားပြောရန်၊ အားပေးကူညီရန်နှင့် နေ့စဉ်အတွေ့အကြုံများ မျှဝေရန်။',
    skill_slug: null,
    category: 'life',
    accent_color: '#6b5445',
    icon_name: 'message-circle',
    sort_order: 9,
  },
]

const descriptions: Record<string, string> = {
  'crochet': 'Share crochet techniques, sample projects and experiences filling orders from home.',
  'tatting': 'Discuss delicate tatting, thread techniques and new patterns.',
  'needle-felting': 'Exchange ideas for needle-felted figures and shapes.',
  'pipe-cleaner-crafts': 'Practise making pipe cleaner flowers and decorations together.',
  'embroidery': 'Share stitches, embroidery patterns and finishing tips.',
  'flower-boutique': 'Learn to arrange flowers and wrap bouquets.',
  'caregiving-balance': 'Share ways to balance caregiving, learning and work.',
  'first-opportunity': 'Discuss first applications, pricing and working with vendors.',
  'general-lounge': 'Meet other workers, share everyday experiences and encourage one another.',
}

export function communityLabel(community: Community, language: 'my' | 'en') {
  const original = DEFAULT_COMMUNITIES.find(item => item.slug === community.slug && item.name_en === community.name_en && item.name_my === community.name_my)
  if (!original) return community.name_my || community.name_en
  return language === 'en' ? original.name_en : original.name_my
}

export function communityDescription(community: Community, language: 'my' | 'en') {
  const original = DEFAULT_COMMUNITIES.find(item => item.slug === community.slug && item.name_en === community.name_en && item.name_my === community.name_my)
  if (!original || original.description_my !== community.description_my) return community.description_my
  return language === 'en' ? descriptions[original.slug] : original.description_my
}

export function communityLabelBySlug(communities: Community[], slug: string, language: 'my' | 'en') {
  const community = communities.find(item => item.slug === slug)
  return community ? communityLabel(community, language) : slug
}
