import jobs from './demo-craft-jobs.json'
import type { Opportunity } from '@/types/domain'
import { deadlineIn } from '@/lib/domain/products'

export function addMissingCraftDemoJobs(opportunities: Opportunity[], vendorId: string): Opportunity[] {
  const result = [...opportunities]
  jobs.forEach(([skill, ...titles], craftIndex) => {
    const count = result.filter(o => o.skill_required === skill && o.status === 'open').length
    const available = titles.filter(title => !result.some(o => o.skill_required === skill && o.title === title && o.status === 'open'))
    for (let i = 0; i < Math.max(0, 2 - count); i++) {
      const title = available[i] ?? titles[i]
      const id = '44444444-4444-4444-8444-' + String(999900000000 + craftIndex * 10 + i)
      if (result.some(o => o.id === id)) continue
      result.push({
        id, vendor_id: vendorId, skill_required: skill, title,
        description: 'Demo order for ' + title + '. Make a consistent batch with neat finishing.',
        quantity: i ? 8 : 12, pay_amount_mmk: i ? 48000 : 36000,
        daily_minutes_needed: i ? 45 : 30, deadline_date: deadlineIn(i ? 14 : 10),
        material_provider: 'vendor', material_availability: 'provided',
        delivery_method: i ? 'worker_delivery' : 'vendor_pickup',
        work_mode: 'remote', status: 'open', created_at: new Date().toISOString(),
      })
    }
  })
  return result
}
