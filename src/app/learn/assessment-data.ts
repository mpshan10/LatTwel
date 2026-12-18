export type Assessment = {
  id: string
  worker_id: string
  module_id: string
  checked: number[]
  photographs: string[]
  notes: string
  status: 'pending' | 'approved' | 'revision'
  submitted_at: string
  reviewed_at: string | null
  feedback: string
}

export const assessmentLabels = {
  pending: 'စစ်ဆေးရန် စောင့်ဆိုင်းနေသည်',
  approved: 'ပြီးမြောက်ပြီး',
  revision: 'ပြန်လည်ပြင်ဆင်ရန် လိုအပ်သည်',
} as const

export const assessmentLabelsEn = {
  pending: 'Pending Review',
  approved: 'Completed',
  revision: 'Revision Required',
} as const

export function getAssessmentLabel(
  status: keyof typeof assessmentLabels,
  lang: 'my' | 'en' = 'my'
): string {
  return lang === 'en' ? assessmentLabelsEn[status] : assessmentLabels[status]
}

export const assessmentColors = {
  pending: 'bg-petal-cream text-espresso-on-honey',
  approved: 'bg-petal-cream text-golden-ochre',
  revision: 'bg-almond-beige text-deep-cocoa',
} as const

export const evidenceTypes = ['image/jpeg','image/png','image/webp']
export const maxEvidenceSize = 5 * 1024 * 1024
