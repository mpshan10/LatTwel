import type { Opportunity } from '@/types/domain'

export function rankOpenOpportunities(opportunities: Opportunity[], skills: string[], minutes: number, interests: string[] = []) {
  const known = new Set(skills.map(skill => skill.trim().toLowerCase()).filter(Boolean))
  const interested = new Set(interests.map(skill => skill.trim().toLowerCase()).filter(Boolean))
  return opportunities
    .filter(opp => opp.status === 'open')
    .map(opp => {
      const recommended = known.has(opp.skill_required.trim().toLowerCase())
      const priority = recommended ? (opp.daily_minutes_needed <= minutes ? 3 : 2) : interested.has(opp.skill_required.trim().toLowerCase()) ? 1 : 0
      return { opp, recommended: recommended || priority === 1, priority }
    })
    .sort((a, b) => b.priority - a.priority)
}

export function itemRate({ quantity, pay_amount_mmk }: Opportunity, language: 'my' | 'en' = 'my') {
  if (quantity <= 0) return language === 'en' ? 'Rate unavailable' : 'လုပ်ခ မဖော်ပြထားပါ'
  const rate = pay_amount_mmk / quantity
  const amount = rate.toLocaleString('en-US', { maximumFractionDigits: 2 })
  return `${(pay_amount_mmk * 100) % quantity ? '≈ ' : ''}${amount} ${language === 'en' ? 'MMK / item' : 'ကျပ် / ခု'}`
}

type Example = { city: string; difficulty: number; tip: string }

const burmeseDetails: Partial<Record<string, Example>> = {
  '44444444-4444-4444-8444-444444444401': {
    city: 'ရန်ကုန်', difficulty: 2, tip: 'ပထမခွက်အောက်ခံကို အချင်း ၁၀ စင်တီမီတာ ရှိမရှိ တိုင်းပါ။ မျက်နှာပြင်ညီပေါ်တွင် ချကြည့်ပြီး အနားများ လိပ်မနေကြောင်း စစ်ပါ။',
  },
  '44444444-4444-4444-8444-444444444402': {
    city: 'မန္တလေး', difficulty: 2, tip: 'ခွက်စွပ်ကို ကော်ဖီခွက်တွင် စွပ်ကြည့်ပါ။ ခွက်ကို မြှောက်လိုက်သည့်အခါ လျှောမကျကြောင်း စစ်ပါ။',
  },
  '44444444-4444-4444-8444-444444444405': {
    city: 'ရန်ကုန်', difficulty: 4, tip: 'လက်ကိုင်နှစ်ဖက်၏ ချည်ကွင်းအရေအတွက်နှင့် အရှည်ကို နှိုင်းယှဉ်ပြီးမှ အဆက်များကို ခိုင်အောင် ချုပ်ပါ။',
  },
  '44444444-4444-4444-8444-444444444406': {
    city: 'မန္တလေး', difficulty: 1, tip: 'စာအုပ်ကြားတွင် ညီညာစွာ ညှပ်နိုင်ရန် ပန်းရိုးကို သေးသေးထိုးပြီး ချည်စများကို သိမ်းပါ။',
  },
  '44444444-4444-4444-8444-444444444407': {
    city: 'ရန်ကုန်', difficulty: 3, tip: 'တစ်စုံစီ ထပ်ကြည့်ပြီး အချင်းနှင့် အနားကွေးများ တူညီကြောင်း စစ်ပါ။',
  },
  '44444444-4444-4444-8444-444444444408': {
    city: 'မန္တလေး', difficulty: 2, tip: 'အစင်းတစ်စင်းစီ၏ အတန်းအရေအတွက်ကို ရေတွက်ပြီး ပထမခွက်စွပ်ကို ၁၂ အောင်စခွက်တွင် စမ်းစွပ်ပါ။',
  },
}

const englishDetails: Partial<Record<string, Example>> = {
  '44444444-4444-4444-8444-444444444401': {
    city: 'Yangon', difficulty: 2, tip: 'Measure the first coaster against a 10 cm circle. Lay it flat to check for curling before making the rest.',
  },
  '44444444-4444-4444-8444-444444444402': {
    city: 'Mandalay', difficulty: 2, tip: 'Check the fit on a takeaway cup and make sure the sleeve stays in place when you lift it.',
  },
  '44444444-4444-4444-8444-444444444405': {
    city: 'Yangon', difficulty: 4, tip: 'Count stitches along each handle and compare the lengths before reinforcing the joins.',
  },
  '44444444-4444-4444-8444-444444444406': {
    city: 'Mandalay', difficulty: 1, tip: 'Keep the stems thin and weave in the yarn ends so the bookmarks sit flat between pages.',
  },
  '44444444-4444-4444-8444-444444444407': {
    city: 'Yangon', difficulty: 3, tip: 'Stack each pair to compare the diameter and check that the scalloped edges line up.',
  },
  '44444444-4444-4444-8444-444444444408': {
    city: 'Mandalay', difficulty: 2, tip: 'Count rows for each stripe and test the first sleeve on a 12 oz cup.',
  },
}

export const previewDetails = { my: burmeseDetails, en: englishDetails }

const craftNames: Record<string, string> = {
  crochet: 'ဇာထိုးပညာ', tatting: 'တက်တင်း ဇာထိုး', 'needle felting': 'သိုးမွှေးအပ်ထိုး',
  'pipe cleaner crafts': 'ပိုက်သန့်စင်တံ လက်မှု', embroidery: 'ပန်းထိုးပညာ', 'flower boutique': 'ပန်းစည်းအလှဆင်ပညာ',
}

export function skillName(skill: string) {
  return craftNames[skill.trim().toLowerCase()] ?? skill
}

// Some browsers fall back to English month names for my-MM.
const months = ['ဇန်နဝါရီ', 'ဖေဖော်ဝါရီ', 'မတ်', 'ဧပြီ', 'မေ', 'ဇွန်',
  'ဇူလိုင်', 'သြဂုတ်', 'စက်တင်ဘာ', 'အောက်တိုဘာ', 'နိုဝင်ဘာ', 'ဒီဇင်ဘာ']
const dateFormat = new Intl.DateTimeFormat('en-US', {
  year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'Asia/Yangon',
})

export function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const parts = Object.fromEntries(dateFormat.formatToParts(date).map(p => [p.type, p.value]))
  return `${parts.year} ခုနှစ်၊ ${months[Number(parts.month) - 1]} ${parts.day} ရက်`
}
