import { z } from 'zod'
import type {
  DailyPlan,
  HouseholdCategory,
  HouseholdItem,
  Profile,
  WorkMode,
} from './domain.ts'

export type GuidanceCategory =
  | 'employment_rights'
  | 'platform_safety'
  | 'personal_safety'
  | 'digital_safety'
  | 'financial_literacy'

export interface VerifiedGuidanceDoc {
  id: string
  category: GuidanceCategory
  sourceTitleMy: string
  sourceTitleEn: string
  publisher: string
  summaryMy: string
  summaryEn: string
  keyPointsMy: string[]
  keyPointsEn: string[]
  keywords: string[]
}

export const GuidanceCitationSchema = z.object({
  id: z.string(),
  category: z.enum([
    'employment_rights',
    'platform_safety',
    'personal_safety',
    'digital_safety',
    'financial_literacy',
  ]),
  sourceTitleMy: z.string(),
  sourceTitleEn: z.string(),
  publisher: z.string(),
  summaryMy: z.string(),
  summaryEn: z.string(),
  keyPointsMy: z.array(z.string()),
  keyPointsEn: z.array(z.string()),
})

export type GuidanceCitation = z.infer<typeof GuidanceCitationSchema>

export const SafetyAlertSchema = z.object({
  type: z.enum(['crisis', 'scam']),
  titleMy: z.string(),
  titleEn: z.string(),
  bodyMy: z.string(),
  bodyEn: z.string(),
  helplines: z.array(z.string()).optional(),
  citationId: z.string().optional(),
})

export type SafetyAlert = z.infer<typeof SafetyAlertSchema>

export interface PersonalSnapshot {
  profile: Pick<
    Profile,
    'busy_hours' | 'daily_minutes' | 'daily_plan_json' | 'location' | 'work_mode'
  >
  householdItems: HouseholdItem[]
}

export const NewHouseholdItemSchema = z.object({
  title: z.string().min(1).max(140),
  category: z.enum(['chore', 'meal', 'grocery', 'family']),
  time_window: z.string().max(80).default(''),
  estimated_minutes: z.number().int().min(5).max(240).default(20),
  notes: z.string().max(300).default(''),
})

export type NewHouseholdItemInput = z.infer<typeof NewHouseholdItemSchema>

export const AssistantAppliedMutationSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('add_household_items'),
    items: z.array(NewHouseholdItemSchema).min(1).max(10),
  }),
  z.object({
    type: z.literal('toggle_household_item'),
    itemId: z.string(),
    done: z.boolean(),
  }),
  z.object({
    type: z.literal('remove_household_item'),
    itemId: z.string(),
  }),
  z.object({
    type: z.literal('update_daily_plan'),
    summary: z.string().min(1),
    sessions: z.array(
      z.object({
        day: z.number().int().min(1),
        timeWindow: z.string().min(1),
        moduleId: z.string().nullable(),
        title: z.string().min(1),
        durationMinutes: z.number().int().min(5).max(240),
        focus: z.string().min(1),
      })
    ),
  }),
  z.object({
    type: z.literal('update_preferences'),
    daily_minutes: z.number().int().min(10).max(480).optional(),
    busy_hours: z.string().max(300).optional(),
    location: z.string().max(100).nullable().optional(),
    work_mode: z.enum(['remote', 'pickup', 'hybrid']).optional(),
  }),
])

export type AssistantAppliedMutation = z.infer<typeof AssistantAppliedMutationSchema>

export const AssistantConfirmActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('confirm_apply_opportunity'),
    opportunityId: z.string(),
    title: z.string(),
    payAmountMmk: z.number().int(),
    deadlineDate: z.string(),
    reason: z.string(),
  }),
  z.object({
    type: z.literal('open_learning_module'),
    moduleId: z.string(),
    title: z.string(),
    skill: z.string(),
  }),
  z.object({
    type: z.literal('open_onboarding'),
    reason: z.string(),
  }),
])

export type AssistantConfirmAction = z.infer<typeof AssistantConfirmActionSchema>

export const AssistantRecommendationSchema = z.object({
  type: z.enum(['skill', 'course', 'opportunity', 'community', 'peer']),
  id: z.string().min(1).max(150),
  title: z.string().min(1),
  description: z.string(),
  reason: z.string().min(1),
  href: z.string(),
}).refine(({ type, href, id }) => {
  // The server checks record membership. Independently reject arbitrary navigation.
  if (type === 'skill') return href === '/learn'
  if (type === 'community') return /^\/circle\/[a-zA-Z0-9_-]+$/.test(href) && href !== '/circle/post'
  if (!/^[\w-]+$/.test(id)) return false
  if (type === 'course') return href === '/learn/' + id
  if (type === 'opportunity') return href === '/opportunities/' + id
  return href === '/circle?peer=' + id
})

export type AssistantRecommendation = z.infer<typeof AssistantRecommendationSchema>

export const AssistantTurnResponseSchema = z.object({
  recommendations: z.array(AssistantRecommendationSchema).max(20).optional(),
  reply: z.string().min(1),
  language: z.enum(['my', 'en', 'mixed']).default('my'),
  transcript: z.string().optional(),
  safetyAlerts: z.array(SafetyAlertSchema).default([]),
  citations: z.array(GuidanceCitationSchema).default([]),
  outOfCorpusLegal: z.boolean().default(false),
  appliedMutations: z.array(AssistantAppliedMutationSchema).default([]),
  confirmActions: z.array(AssistantConfirmActionSchema).default([]),
  updatedDailyPlan: z
    .object({
      source: z.enum(['gemini', 'fallback']),
      generatedAt: z.string(),
      summary: z.string(),
      sessions: z.array(
        z.object({
          day: z.number().int().min(1),
          timeWindow: z.string(),
          moduleId: z.string().nullable(),
          title: z.string(),
          durationMinutes: z.number().int(),
          focus: z.string(),
        })
      ),
    })
    .optional(),
  source: z.enum(['gemini', 'fallback']).default('fallback'),
})

export type AssistantTurnResponse = z.infer<typeof AssistantTurnResponseSchema>

export interface AssistantContextHint {
  page: 'learn' | 'opportunities' | 'opportunity-detail' | 'assignments' | 'onboarding' | 'other'
  opportunityId?: string
  applicationId?: string
  presetPrompt?: string
  focusTopic?: 'household' | 'schedule' | 'rights' | 'matching' | 'emergency'
}

export interface AssistantMessage {
  matching?: boolean
  id: string
  role: 'user' | 'assistant'
  text: string
  createdAt: string
  imagePreviewUrl?: string
  response?: AssistantTurnResponse
  undoEntryId?: string
  mutationLabels?: string[]
}

export interface UndoEntry {
  id: string
  label: string
  prev: PersonalSnapshot
  createdAt: number
}

export type { DailyPlan, HouseholdCategory, HouseholdItem, WorkMode }
