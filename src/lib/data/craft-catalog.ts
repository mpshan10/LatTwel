import catalog from './craft-catalog.json'
import type { LearningModule } from '@/types/domain'

const MYANMAR_CRAFT_LABELS: Record<string, string> = {
  crochet: 'ဇာထိုးပညာ',
  tatting: 'တက်တင်း ဇာထိုး',
  'needle felting': 'သိုးမွှေးအပ်ထိုး',
  'pipe cleaner crafts': 'ပိုက်သန့်စင်တံ လက်မှု',
  embroidery: 'ပန်းထိုးပညာ',
  'flower boutique': 'ပန်းစည်းပြုလုပ်ခြင်း',
}

export const craftCategories = catalog.map(({ key, label }) => ({
  key,
  label: MYANMAR_CRAFT_LABELS[key] ?? label,
  labelEn: label,
}))
export const craftLabel = (key: string, lang: 'my' | 'en' = 'my') => {
  const entry = craftCategories.find((category) => category.key === key)
  if (lang === 'en') return entry?.labelEn ?? key
  return MYANMAR_CRAFT_LABELS[key] ?? entry?.label ?? key
}
export const craftModules: LearningModule[] = catalog.flatMap(category => category.modules.map((module, index) => ({
  id: module.id,
  skill: category.key,
  title: module.title,
  summary: module.summary,
  order_index: index + 1,
  duration_minutes: module.durationMinutes,
  requires_practice_sample: true,
  steps: module.checklist,
})))

export const craftContent = new Map(catalog.flatMap(category => category.modules.map(module => [module.id,module] as const)))
export const craftImage = (key: string) => {
  const index = craftCategories.findIndex(category => category.key === key)
  return index >= 0 ? '/learn-craft-' + (index + 1) + '.webp' : undefined
}

