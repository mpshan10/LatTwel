export const crochetProducts = [
  'Handmade Crochet Coasters',
  'Crochet Keychains',
  'Crochet Flowers',
  'Crochet Tote Bags',
  'Crochet Headbands',
  'Crochet Phone Pouches',
  'Crochet Cup Sleeves',
  'Crochet Table Mats',
  'Crochet Scrunchies',
  'Crochet Amigurumi Toys',
] as const

export function deadlineIn(days: number) {
  const date = new Date(Date.now() + days * 86400000)
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Yangon' }).format(
    date
  )
}

export interface OpportunityDraft {
  title: string
  description: string
  quantity: number
  payAmountMmk: number
  dailyMinutesNeeded: number
  deadlineDate: string
  materialProvider: 'vendor' | 'worker' | ''
  deliveryMethod: 'vendor_pickup' | 'worker_delivery' | ''
  materialNotes: string
  deliveryNotes: string
}

export function validateDraft(draft: OpportunityDraft) {
  const { title, quantity, payAmountMmk, dailyMinutesNeeded, deadlineDate } =
    draft
  if (!crochetProducts.some((product) => product === title))
    return 'Select a crochet product.'
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999)
    return 'Enter 1 to 999 pieces.'
  if (
    !Number.isInteger(payAmountMmk) ||
    payAmountMmk < 1000 ||
    payAmountMmk > 2147483647 ||
    payAmountMmk % 500
  )
    return 'Enter a total of at least 1,000 MMK in steps of 500 MMK.'
  if (
    !Number.isInteger(dailyMinutesNeeded) ||
    dailyMinutesNeeded < 15 ||
    dailyMinutesNeeded > 120
  )
    return 'Enter 15 to 120 whole minutes per day.'
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(deadlineDate) ||
    !Number.isFinite(Date.parse(deadlineDate)) ||
    new Date(deadlineDate).toISOString().slice(0, 10) !== deadlineDate ||
    deadlineDate < deadlineIn(1)
  )
    return 'Choose a future deadline.'
  if (!['vendor', 'worker'].includes(draft.materialProvider))
    return 'Choose who provides the raw materials.'
  if (!['vendor_pickup', 'worker_delivery'].includes(draft.deliveryMethod))
    return 'Choose how the products will be collected.'
  if (
    [draft.description, draft.materialNotes, draft.deliveryNotes].some(
      (v) => v.length > 400
    )
  )
    return 'Keep each set of instructions within 400 characters.'
}
