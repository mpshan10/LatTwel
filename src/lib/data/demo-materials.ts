import materials from './demo-materials.json'
import type { Opportunity } from '@/types/domain'

const supplies: Record<string, string> = materials

// Only update the fixed IDs reserved for seeded Local Preview orders.
export function addDemoMaterialDetails(opportunities: Opportunity[], claimedIds: Set<string>): Opportunity[] {
  const seeded = opportunities.filter(o => o.status === 'open' &&
    !claimedIds.has(o.id) && /^44444444-4444-4444-8444-(55555555\d{4}|88888888888\d|9999\d{8}|77777777770\d|44444444440[1-9])$/.test(o.id) && supplies[o.skill_required])
    .sort((a, b) => a.skill_required.localeCompare(b.skill_required) || a.id.localeCompare(b.id))
  const vendorIds = new Set<string>()
  const skills = new Set<string>()
  for (const o of seeded) {
    if (skills.has(o.skill_required)) continue
    skills.add(o.skill_required)
    vendorIds.add(o.id)
    if (vendorIds.size === 5) break
  }
  const ids = new Set(seeded.map(o => o.id))
  const mixedIds = new Set([...vendorIds].slice(0, 2))
  return opportunities.map(o => !ids.has(o.id) ? o : {
    ...o,
    material_provider: vendorIds.has(o.id) ? 'vendor' : 'worker',
    material_availability: vendorIds.has(o.id) ? 'provided' : null,
    material_notes: supplies[o.skill_required],
    worker_material_notes: mixedIds.has(o.id) ? 'Measuring tape, personal scissors' : null,
  })
}
