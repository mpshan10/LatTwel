import assert from 'node:assert/strict'
import test from 'node:test'

import {
  explicitRequestedLanguage,
  replyMatchesLanguage,
  resolveAiLanguage,
  aiLanguageInstruction,
} from '../src/lib/ai/language.ts'
import { planTurn } from '../src/lib/ai/advisor.ts'
import { runDeterministicAssistant } from '../src/lib/ai/fallback-orchestrator.ts'

const worker = {
  id: '22222222-2222-4222-8222-222222222201',
  name: 'သီရိ',
  role: 'worker',
  business_name: null,
  skills: [],
  is_work_ready: false,
  experienced: false,
  daily_minutes: 30,
  busy_hours: '',
  skill_goal: 'crochet',
  location: 'Yangon',
  work_mode: 'remote',
  practice_sample_url: null,
  daily_plan_json: null,
  created_at: new Date().toISOString(),
}

test('language priority uses explicit request before selected app language', () => {
  assert.equal(explicitRequestedLanguage('Please explain this in English.'), 'en')
  assert.equal(explicitRequestedLanguage('မြန်မာလို ဖြေပေးပါ'), 'my')
  assert.equal(resolveAiLanguage({ text: 'Can you explain Digital Marketing?', selectedLanguage: 'my' }), 'my')
  assert.equal(resolveAiLanguage({ text: 'Please explain in English.', selectedLanguage: 'my' }), 'en')
  assert.equal(resolveAiLanguage({ text: 'တစ်နေ့ကို 30 minutes ရတယ်', selectedLanguage: 'my' }), 'my')
})

test('advisor routing preserves Myanmar mode for English input', () => {
  const plan = planTurn({
    text: 'Can you recommend a skill I can learn in 30 minutes per day?',
    language: 'my',
    history: [],
  })
  assert.equal(plan.language, 'my')
  assert.equal(plan.minutes, 30)
  assert.equal(resolveAiLanguage({ text: 'Please explain in English.', selectedLanguage: 'my' }), 'en')
})

test('deterministic fallback follows the selected language and language switching', () => {
  const run = (text, language) => runDeterministicAssistant({
    text,
    language,
    worker,
    householdItems: [],
    modules: [],
    progress: [],
    opportunities: [],
    applications: [],
  })
  assert.equal(run('မင်္ဂလာပါ။ ဒီနေ့ ဘာတွေ သင်ယူသင့်လဲ။', 'my').language, 'my')
  assert.equal(run('Hello', 'en').language, 'en')
  assert.equal(run('Hello', 'my').language, 'my')
  assert.equal(run('Please explain this in English.', 'my').language, 'en')
})

test('mixed technical terms remain Myanmar-first in Myanmar mode', () => {
  const instruction = aiLanguageInstruction('my')
  assert.match(instruction, /Myanmar Unicode/)
  assert.match(instruction, /Digital Marketing/)
  assert.equal(replyMatchesLanguage('တစ်နေ့တွင် HTML နှင့် CSS ကို အခြေခံကနေ စသင်နိုင်ပါတယ်။', 'my'), true)
  assert.equal(replyMatchesLanguage('This is a complete English reply.', 'my'), true) // Short technical fallback is not enough to reject a model response.
  assert.equal(replyMatchesLanguage('Learn HTML from the beginning and complete one exercise. '.repeat(4), 'my'), false)
})

test('opportunity and community text stays language-safe and grounded', () => {
  const plan = planTurn({
    text: 'ဒီအလုပ်အကိုင်အခွင့်အလမ်းကို ရဖို့ ဘာအတတ်ပညာတွေ သင်ယူဖို့လိုလဲ။',
    language: 'my',
    history: [],
  })
  assert.equal(plan.language, 'my')
  assert.equal(plan.needsSelection, true)

  const social = planTurn({
    text: 'ကလေးတွေကို ပြုစုပျိုးထောင်ရတာ အခက်အခဲရှိနေပါတယ်။ တခြားမိခင်တွေနဲ့ ဆွေးနွေးချင်ပါတယ်။',
    language: 'my',
    history: [],
  })
  assert.equal(social.language, 'my')
  assert.equal(social.intent, 'community')
})
