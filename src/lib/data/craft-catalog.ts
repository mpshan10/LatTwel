import catalog from './craft-catalog.json'
import type { LearningModule } from '@/types/domain'

export const craftCategories = catalog.map(({ key, label }) => ({ key, label }))
export const craftLabel = (key: string) => craftCategories.find(category => category.key === key)?.label ?? key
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

