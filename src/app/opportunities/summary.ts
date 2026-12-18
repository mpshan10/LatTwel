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

export function itemRate({ quantity, pay_amount_mmk }: Opportunity) {
  if (quantity <= 0) return 'Rate unavailable'
  const rate = pay_amount_mmk / quantity
  const amount = rate.toLocaleString('en-US', { maximumFractionDigits: 2 })
  return `${(pay_amount_mmk * 100) % quantity ? '≈ ' : ''}${amount} MMK / item`
}

type Example = { city: string; difficulty: number; tip: string }

export const previewDetails: Partial<Record<string, Example>> = {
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
