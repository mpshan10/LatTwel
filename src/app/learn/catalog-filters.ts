import type { LearningModule } from '@/types/domain'
import { craftLabel } from '@/lib/data/craft-catalog'
import { moduleTutorial } from './module-content'
import type { Assessment } from './assessment-data'

export const learningStatuses = ['Not Started', 'In Progress', 'Pending Review', 'Revision Required', 'Completed'] as const
export type LearningStatus = typeof learningStatuses[number]

export const learningStatusLabels: Record<LearningStatus, string> = {
  'Not Started': 'မစတင်ရသေးပါ',
  'In Progress': 'လေ့လာနေဆဲ',
  'Pending Review': 'စစ်ဆေးရန် စောင့်ဆိုင်းနေသည်',
  'Revision Required': 'ပြန်လည်ပြင်ဆင်ရန် လိုအပ်သည်',
  Completed: 'ပြီးမြောက်ပြီး',
}

export function getLearningStatusLabel(status: LearningStatus, lang: 'my' | 'en' = 'my'): string {
  return lang === 'en' ? status : learningStatusLabels[status]
}

export const difficultyLabels: Record<string, string> = {
  Beginner: 'အခြေခံအဆင့်',
  'Beginner practice': 'အခြေခံ လေ့ကျင့်ခန်း',
  Intermediate: 'အလယ်အလတ်အဆင့်',
  Advanced: 'အဆင့်မြင့်',
}

export function getDifficultyLabel(difficulty: string, lang: 'my' | 'en' = 'my'): string {
  return lang === 'en' ? difficulty : (difficultyLabels[difficulty] ?? difficulty)
}

export const statusColors: Record<LearningStatus,string> = {
  'Not Started': 'bg-sandstone-band text-warm-umber',
  'In Progress': 'bg-petal-cream text-golden-ochre',
  'Pending Review': 'bg-petal-cream text-espresso-on-honey',
  'Revision Required': 'bg-almond-beige text-deep-cocoa',
  Completed: 'bg-petal-cream text-golden-ochre',
}

export function learningStatus(completed: boolean, progress?: Assessment['status'] | 'practice'): LearningStatus {
  if (completed || progress === 'approved') return 'Completed'
  if (progress === 'pending') return 'Pending Review'
  if (progress === 'revision') return 'Revision Required'
  return progress === 'practice' ? 'In Progress' : 'Not Started'
}

export const defaultFilters = { query: '', category: '', difficulty: '', status: '', duration: '' }

export function filterModules(modules: LearningModule[], filters: typeof defaultFilters, statusById: Record<string,LearningStatus>) {
  const terms = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return modules.filter(module => {
    const tutorial = moduleTutorial(module)
    if (filters.category && module.skill !== filters.category) return false
    if (filters.difficulty && tutorial?.difficulty !== filters.difficulty) return false
    if (filters.status && (statusById[module.id] ?? 'Not Started') !== filters.status) return false
    const minutes = module.duration_minutes
    if (filters.duration === 'short' && minutes >= 30) return false
    if (filters.duration === 'medium' && (minutes < 30 || minutes > 60)) return false
    if (filters.duration === 'long' && minutes <= 60) return false
    const searchText = [module.title, craftLabel(module.skill, 'my'), craftLabel(module.skill, 'en'), module.summary,...module.steps,...(tutorial?.skills ?? []),...(tutorial?.materials ?? []),...(tutorial?.outcomes ?? [])].join(' ').toLowerCase()
    return terms.every(term => searchText.includes(term))
  })
}


