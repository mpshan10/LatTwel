import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { retrieveVerifiedGuidance } from '../src/lib/ai/retriever.ts'
import { detectSafetyAlerts } from '../src/lib/ai/safety.ts'
import { runDeterministicAssistant } from '../src/lib/ai/fallback-orchestrator.ts'
import { buildFallbackDailyPlan } from '../src/lib/domain/schedule.ts'
import {
  buildReadinessBridge,
  evaluateOpportunityFit,
  evaluateOpportunityMatch,
} from '../src/lib/domain/matching.ts'
import { AssistantTurnResponseSchema } from '../src/types/assistant.ts'

const guidancePack = JSON.parse(
  readFileSync('src/lib/data/verified-guidance.json', 'utf8').replace(/^\uFEFF/, '')
)
const validIds = new Set(guidancePack.map((d) => d.id))

const baseWorker = {
  id: '22222222-2222-4222-8222-222222222201',
  name: 'သီရိ',
  role: 'worker',
  business_name: null,
  skills: [],
  is_work_ready: false,
  experienced: false,
  daily_minutes: 30,
  busy_hours: 'မနက် ၇:၀၀–၉:၀၀',
  skill_goal: 'crochet',
  location: 'Yangon',
  work_mode: 'remote',
  practice_sample_url: null,
  daily_plan_json: null,
  created_at: new Date().toISOString(),
}

const sampleModules = [
  {
    id: 'm-1',
    skill: 'crochet',
    title: 'Foundation Chain',
    summary: 'Learn chain tension',
    steps: ['Step 1'],
    order_index: 1,
    duration_minutes: 30,
    requires_practice_sample: true,
  },
  {
    id: 'm-2',
    skill: 'crochet',
    title: 'Single Crochet',
    summary: 'Practice single crochet rows',
    steps: ['Step 1'],
    order_index: 2,
    duration_minutes: 45,
    requires_practice_sample: true,
  },
]

const sampleOpp = {
  id: 'opp-1',
  vendor_id: 'v-1',
  title: '20 Cotton Coasters',
  description: 'Crochet coasters',
  skill_required: 'crochet',
  quantity: 20,
  pay_amount_mmk: 36000,
  daily_minutes_needed: 30,
  location: 'Yangon',
  work_mode: 'remote',
  deadline_date: '2026-12-25',
  status: 'open',
  created_at: new Date().toISOString(),
}

test('1. Bilingual RAG retrieval returns valid verified citations', () => {
  const myRes = retrieveVerifiedGuidance('လုပ်ခနှင့် အလုပ်သမား အခွင့်အရေး', 3)
  assert.ok(myRes.matches.length > 0)
  for (const c of myRes.matches) assert.ok(validIds.has(c.id))

  const enRes = retrieveVerifiedGuidance('fair pay and deadline rights', 3)
  assert.ok(enRes.matches.length > 0)
  for (const c of enRes.matches) assert.ok(validIds.has(c.id))
})

test('2. Crisis and harassment signals deterministically raise priority crisis alert', () => {
  const myAlerts = detectSafetyAlerts('အိမ်မှာ ရိုက်နှက်ခြိမ်းခြောက်နေလို့ အန္တရာယ်ရှိနေပါတယ်')
  assert.ok(myAlerts.some((a) => a.type === 'crisis'))
  assert.ok(myAlerts[0].helplines?.length > 0)

  const enAlerts = detectSafetyAlerts('He is threatening me with domestic violence and I feel unsafe')
  assert.ok(enAlerts.some((a) => a.type === 'crisis'))
})

test('3. OTP, KBZPay/WavePay PIN, and upfront deposit trigger deterministic scam alert', () => {
  const myAlerts = detectSafetyAlerts('အလုပ်ရဖို့ KBZPay PIN နဲ့ ကြိုတင်စပေါ်ငွေ ၅၀၀၀ လွှဲခိုင်းတယ်')
  assert.ok(myAlerts.some((a) => a.type === 'scam'))

  const enAlerts = detectSafetyAlerts('Vendor asked for my OTP code and an upfront registration fee')
  assert.ok(enAlerts.some((a) => a.type === 'scam'))
})

test('4. Out-of-corpus legal/tax/visa query refuses fabricated citations', () => {
  const res = runDeterministicAssistant({
    text: 'Can you advise me on corporate income tax law and divorce custody court filings?',
    worker: baseWorker,
    householdItems: [],
    modules: sampleModules,
    progress: [],
    opportunities: [sampleOpp],
    applications: [],
  })
  assert.equal(res.outOfCorpusLegal, true)
  assert.ok(res.reply.toLowerCase().includes('not formal legal advice') || res.reply.includes('ဥပဒေ'))
  for (const c of res.citations) assert.ok(validIds.has(c.id))
})

test('5. Household Routine blocks guide Daily Plan free-slot scheduling', () => {
  const household = [
    {
      id: 'h-1',
      worker_id: baseWorker.id,
      title: 'Morning school run',
      category: 'family',
      time_window: 'မနက် ၈:၀၀–၁၀:၃၀',
      estimated_minutes: 60,
      done: false,
      notes: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    {
      id: 'h-2',
      worker_id: baseWorker.id,
      title: 'Evening dinner prep',
      category: 'meal',
      time_window: 'ညနေ ၅:၃၀–၇:၃၀',
      estimated_minutes: 45,
      done: false,
      notes: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  ]

  const plan = buildFallbackDailyPlan({
    dailyMinutes: 30,
    busyHours: 'မနက်ပိုင်း အလုပ်များသည်',
    skillGoal: 'crochet',
    remainingModules: sampleModules,
    householdItems: household,
    startDay: 2,
  })

  assert.equal(plan.sessions.length, 3) // 30m + 45m split into 30m + 15m
  assert.equal(plan.sessions[0].day, 2)
  for (const s of plan.sessions) {
    assert.ok(s.durationMinutes <= 30)
    assert.ok(!s.timeWindow.includes('မနက် ၁၀:၀၀'))
  }
})

test('6. Work-Ready gate preserved while fit scoring and Readiness Bridge work', () => {
  const unreadyMatch = evaluateOpportunityMatch(baseWorker, sampleOpp)
  assert.equal(unreadyMatch.eligible, false)

  const bridge = buildReadinessBridge(baseWorker, sampleOpp, sampleModules, [])
  assert.equal(bridge.missingModules.length, 2)
  assert.equal(bridge.totalMissingMinutes, 75)
  assert.equal(bridge.estimatedDays, 3)

  const readyWorker = { ...baseWorker, is_work_ready: true, skills: ['crochet'] }
  const fit = evaluateOpportunityFit(readyWorker, sampleOpp, [])
  assert.equal(fit.match.eligible, true)
  assert.equal(fit.locationFit, true)
  assert.equal(fit.workModeFit, true)
  assert.equal(fit.fitScore, 100)
})

test('7. Chained emergency + dinner request passes Zod schema without auto-applying', () => {
  const res = runDeterministicAssistant({
    text: 'ဒီနေ့ ကလေးနေမကောင်းလို့ သင်ခန်းစာရွှေ့ပြီး လွယ်ကူတဲ့ ညစာနဲ့ ဈေးဝယ်စာရင်း စီစဉ်ပေးပါ',
    worker: { ...baseWorker, is_work_ready: true, skills: ['crochet'] },
    householdItems: [],
    modules: sampleModules,
    progress: [],
    opportunities: [sampleOpp],
    applications: [
      {
        id: 'app-1',
        opportunity_id: sampleOpp.id,
        worker_id: baseWorker.id,
        status: 'assigned',
        submission_image_url: null,
        submission_notes: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        opportunity: sampleOpp,
      },
    ],
  })

  const parsed = AssistantTurnResponseSchema.safeParse(res)
  assert.equal(parsed.success, true)
  assert.ok(res.appliedMutations.some((m) => m.type === 'add_household_items'))
  assert.ok(res.appliedMutations.some((m) => m.type === 'update_daily_plan'))
  // Never auto-applies to Opportunities
  assert.equal(
    res.appliedMutations.some((m) => String(m.type).includes('apply')),
    false
  )
})
