export type Vendor = { name: string }

export type ProductionRequest = {
  id: string
  vendor: string
  title: string
  qty: number
  pay: number
  minutes: number
  stage: 0 | 1 | 2 | 3 | 4
  note?: string
}
