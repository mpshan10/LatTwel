export type Role = 'worker' | 'vendor'

export type WorkMode = 'remote' | 'pickup' | 'hybrid'

export type HouseholdCategory = 'chore' | 'meal' | 'grocery' | 'family'

export interface HouseholdItem {
  id: string
  worker_id: string
  title: string
  category: HouseholdCategory
  time_window: string
  estimated_minutes: number
  done: boolean
  notes: string
  created_at: string
  updated_at: string
}

export type OpportunityStatus = 'open' | 'assigned' | 'completed'

export type ApplicationStatus =
  | 'applied'
  | 'assigned'
  | 'submitted'
  | 'paid'
  | 'not_selected'

export type CircleTag = 'Tips' | 'Wins' | 'Support' | 'Question' | 'Progress'

export type CircleSort = 'hot' | 'new' | 'top'

export interface DailyPlanSession {
  day: number
  timeWindow: string
  moduleId: string | null
  title: string
  durationMinutes: number
  focus: string
}

export interface DailyPlan {
  source: 'gemini' | 'fallback'
  generatedAt: string
  summary: string
  sessions: DailyPlanSession[]
}

export interface Profile {
  bio?: string
  previewBio?: string
  id: string
  name: string
  role: Role
  business_name: string | null
  skills: string[]
  is_work_ready: boolean
  experienced: boolean
  daily_minutes: number
  busy_hours: string
  skill_goal: string
  craft_interests?: string[]
  location?: string | null
  work_mode?: WorkMode
  practice_sample_url: string | null
  daily_plan_json: DailyPlan | null
  peer_matching_enabled?: boolean
  created_at: string
}

export interface LearningModule {
  id: string
  skill: string
  title: string
  summary: string
  steps: string[]
  order_index: number
  duration_minutes: number
  requires_practice_sample: boolean
  archived_at?: string | null
}

export interface WorkerModuleProgress {
  worker_id: string
  module_id: string
  completed: boolean
  practice_sample_url: string | null
  completed_at: string | null
}

export interface Opportunity {
  id: string
  vendor_id: string
  vendor_name?: string
  title: string
  description: string
  skill_required: string
  quantity: number
  pay_amount_mmk: number
  daily_minutes_needed: number
  material_availability?: 'provided' | 'available' | 'awaiting' | null
  location?: string | null
  work_mode?: WorkMode
  deadline_date: string
  material_provider?: 'vendor' | 'worker' | null
  material_notes?: string | null
  worker_material_notes?: string | null
  delivery_method?: 'vendor_pickup' | 'worker_delivery' | null
  delivery_notes?: string | null
  status: OpportunityStatus
  created_at: string
}

export interface Application {
  id: string
  opportunity_id: string
  worker_id: string
  status: ApplicationStatus
  worker_message?: string
  deadline_confirmed?: boolean
  submission_image_url: string | null
  submission_notes: string | null
  submitted_at?: string | null
  paid_at?: string | null
  created_at: string
  updated_at: string
  opportunity?: Opportunity
  worker?: Pick<
    Profile,
    'id' | 'name' | 'bio' | 'is_work_ready' | 'skills' | 'daily_minutes' | 'experienced' | 'skill_goal' | 'craft_interests'
    | 'practice_sample_url' | 'previewBio'
  >
}

export interface PayoutTransaction {
  id: string
  application_id: string
  opportunity_id: string
  vendor_id: string
  worker_id: string
  amount_mmk: number
  currency: string
  status: 'recorded' | 'disbursed' | 'failed'
  payment_method: string
  reference_note: string
  recorded_at: string
}

export interface Community {
  id: string
  slug: string
  name_en: string
  name_my: string
  description_my: string
  skill_slug: string | null
  category: 'craft' | 'life'
  accent_color: string
  icon_name: string
  sort_order: number
  member_count?: number
  post_count?: number
  is_joined?: boolean
}

export interface CirclePost {
  id: string
  author_id: string
  author_name?: string
  author_is_work_ready?: boolean
  community_id: string
  community_slug?: string
  community_name_my?: string
  title: string
  tag: CircleTag
  content: string
  image_url: string | null
  likes_count: number
  comments_count: number
  upvoted_by_me?: boolean
  created_at: string
}

export interface CircleComment {
  id: string
  post_id: string
  parent_id: string | null
  author_id: string
  author_name?: string
  author_is_work_ready?: boolean
  content: string
  is_deleted: boolean
  upvotes_count: number
  upvoted_by_me?: boolean
  created_at: string
  updated_at: string
}

export interface PeerWorkerSummary {
  id: string
  name: string
  bio: string
  skill_goal: string
  craft_interests: string[]
  skills: string[]
  is_work_ready: boolean
  work_mode: WorkMode
  daily_minutes: number
  location: string | null
  peer_matching_enabled: boolean
  joined_community_slugs: string[]
  posts_count: number
}

export type LearningPartnerStatus = 'pending' | 'accepted' | 'declined'

export interface LearningPartnerRequest {
  id: string
  sender_id: string
  recipient_id: string
  status: LearningPartnerStatus
  intro_note: string
  created_at: string
  updated_at: string
}

export interface PeerMatchRecommendation {
  worker: PeerWorkerSummary
  score: number
  sharedInterests: string[]
  sharedCommunities: string[]
  reasonsMy: string[]
  icebreakerMy: string
  aiSource: 'gemini' | 'deterministic'
}

export interface CommunityRecommendation {
  community: Community
  score: number
  reasonMy: string
  aiSource: 'gemini' | 'deterministic'
}

export interface CircleWorkerBadge {
  id: string
  name: string
  is_work_ready: boolean
}

export interface CircleDirectMessage {
  id: string
  sender_id: string
  recipient_id: string
  body: string
  read_at: string | null
  created_at: string
}

export interface ChatThreadSummary {
  otherWorkerId: string
  otherWorkerName: string
  otherIsWorkReady: boolean
  lastMessage: CircleDirectMessage
  unreadCount: number
}

export interface VendorImpactRow {
  vendor_id: string
  vendor_name: string
  completed_opportunities: number
  workers_supported: number
  total_paid_mmk: number
}

export interface MonthlyImpactPoint {
  month: string
  compensation_mmk: number
  completed_opportunities: number
}

export interface ImpactReportData {
  work_ready_workers: number
  completed_opportunities: number
  total_compensation_mmk: number
  active_vendors: number
  vendor_breakdown: VendorImpactRow[]
  monthly_series: MonthlyImpactPoint[]
  skill_breakdown: { skill: string; ready_count: number }[]
}
