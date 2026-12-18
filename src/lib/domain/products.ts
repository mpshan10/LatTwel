import catalog from './handmade-products.json'
import coasterDesigns from '../data/demo-coaster-designs.json'

export type ProductLanguage = 'my' | 'en'
export const productCategories = catalog

export function categoryFor(skill: string) {
  return catalog.find((category) => category.key === skill.trim().toLowerCase())
}

export function demoCoasterDesign(skill: string, title: string) {
  return skill === 'crochet' ? coasterDesigns.find(item => item.title === title) : undefined
}

export function productDescription(skill: string, title: string, description: string, language: ProductLanguage) {
  const design = demoCoasterDesign(skill, title)
  return language === 'my' && description === design?.description ? design.descriptionMy : description
}

export function productLabel(
  skill: string,
  title: string,
  language: ProductLanguage
) {
  if (language === 'my' && skill === 'crochet') {
    const design = demoCoasterDesign(skill, title)
    if (design) return design.titleMy
  }
  return (
    categoryFor(skill)?.products.find((product) => product.en === title)?.[
      language
    ] ?? title
  )
}

// Keep the original preview order names stable for their linked applications.
export const legacyCrochetProducts = [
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
  category: string
  productId: string
  description: string
  quantity: number
  payAmountMmk: number
  dailyMinutesNeeded: number
  deadlineDate: string
  materialProvider: 'vendor' | 'worker' | ''
  deliveryMethod: 'vendor_pickup' | 'worker_delivery' | ''
  materialNotes: string
  workerMaterialNotes?: string
  deliveryNotes: string
}

export function validateDraft(draft: OpportunityDraft) {
  const {
    category,
    productId,
    quantity,
    payAmountMmk,
    dailyMinutesNeeded,
    deadlineDate,
  } = draft
  if (
    !categoryFor(category)?.products.some((product) => product.id === productId)
  )
    return 'Select a product from the chosen category.'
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
  if (draft.materialProvider === 'vendor' && !draft.materialNotes.trim())
    return 'List the materials and tools the Vendor will provide.'
  if (!['vendor_pickup', 'worker_delivery'].includes(draft.deliveryMethod))
    return 'Choose how the products will be collected.'
  if (
    [draft.description, draft.materialNotes, draft.workerMaterialNotes ?? '', draft.deliveryNotes].some(
      (v) => v.length > 400
    )
  )
    return 'Keep each set of instructions within 400 characters.'
}
