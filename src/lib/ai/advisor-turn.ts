import type { SupabaseClient } from '@supabase/supabase-js'
import { AssistantTurnResponseSchema, type AssistantContextHint } from '@/types/assistant'
import { createAdvisorData } from './advisor-data'
import { bounded, executePlan, planTurn, verifiedCards } from './advisor'
import { selectTools, tutor } from './advisor-model'
import { advisorResponse } from './advisor-response'
import { checkRateLimit } from './gemini'
import { detectSafetyAlerts } from './safety'
import { getGuidanceById } from './retriever'

let active = 0
export async function advisorTurn(payload: {
  text:string
  history:{role:'user'|'assistant';text:string}[]
  language?:'my'|'en'
  contextHint?:AssistantContextHint
  applications:{opportunity_id:string}[]
}, client:SupabaseClient|null, sessionKey:string) {
  const plan=planTurn(payload)
  if (!plan) return null
  const {language,intent}=plan
  const t=(my:string,en:string)=>language==='my'?my:en
  const safetyAlerts=detectSafetyAlerts(plan.text)
  const citations=safetyAlerts.flatMap(a=>a.citationId?[getGuidanceById(a.citationId)].filter(Boolean):[])
  const simple=(reply:string)=>AssistantTurnResponseSchema.parse({reply,language,safetyAlerts,citations})
  if (intent==='deny') return simple(t(
    'သူတစ်ပါး၏ ကိုယ်ရေးအချက်အလက်၊ လျှို့ဝှက်စာများနှင့် စနစ်သော့များကို မပေးနိုင်ပါ။',
    'I cannot access private records, share secrets or run database commands.'))
  if (safetyAlerts.length) return simple(safetyAlerts.map(a=>t(a.bodyMy,a.bodyEn)).join('\n'))
  if (active>=8 || !checkRateLimit('advisor:'+sessionKey,30,60000)) return simple(t(
    'ခဏစောင့်ပြီး ထပ်မေးပေးပါ။','Please wait a moment before asking again.'))
  const controller=new AbortController()
  active++
  try {
    const run=async()=>{
      const data=client ? await createAdvisorData(client,controller.signal)
        : (await import('./advisor-preview')).previewAdvisor(payload)
      const calls=await selectTools(plan)
      const {input,failures,needsSelection}=await executePlan(plan,data,calls)
      if (needsSelection) return simple(t(
        'အလုပ်အခွင့်အလမ်း စာမျက်နှာမှာ စိတ်ဝင်စားတဲ့အလုပ်ကို ဖွင့်ပြီး အဲဒီနေရာကနေ မေးပေးပါ။',
        'Open the job you mean in Opportunities and ask from its detail page so I can check its requirements.'))
      const unavailable=t('အချက်အလက်အချို့ မရသေးပါ။ ခဏနေ ထပ်စမ်းကြည့်ပါ။',
        'Some records could not be checked. Please try again shortly.')
      if (failures.includes('opportunities') && intent==='opportunity' ||
          failures.includes('communities') && intent==='community' ||
          failures.includes('peers') && intent==='peer' ||
          failures.includes('learning') && intent==='lesson') return simple(unavailable)
      if (intent==='opportunity' && plan.opportunityId && !input.opportunities?.length)
        return simple(t('ဒီအလုပ်ကို လက်ရှိဖွင့်ထားတဲ့ အလုပ်တွေထဲမှာ မတွေ့ပါ။','I could not find this job among available open opportunities.'))
      const answer=advisorResponse(input)
      const recommendations=verifiedCards(answer.recommendations,input)
      const explanation=await tutor(input)
      const progressWarning=data.profile.progressUnavailable && input.learning ?
        t('ပြီးထားတဲ့သင်ခန်းစာအားလုံးကို မစစ်ဆေးနိုင်သေးပါ။','I could not verify all completed lessons.') : ''
      const guidance=explanation ? t('လေ့ကျင့်ရန် အကြံပြုချက်','General practice guidance')+'\n'+explanation : answer.reply
      const reply=[guidance,progressWarning,failures.length?unavailable:''].filter(Boolean).join('\n\n')
      const job=input.opportunities?.find(o=>o.id===plan.opportunityId)
      const confirmActions=[]
      if (intent==='opportunity' && job?.pay_amount_mmk && /\bapply\b|လျှောက်/i.test(plan.text)
          && data.profile.is_work_ready && data.profile.skills.includes(job.skill_required)
          && data.profile.daily_minutes>=job.daily_minutes_needed
          && !(await data.hasApplied(job.id).catch(()=>true))) {
        confirmActions.push({type:'confirm_apply_opportunity',opportunityId:job.id,title:job.title,
          payAmountMmk:job.pay_amount_mmk,deadlineDate:job.deadline_date,
          reason:t('မလျှောက်မီ သတ်မှတ်ချက်များကို စစ်ဆေးပါ။','Review the terms before applying.')})
      }
      return AssistantTurnResponseSchema.parse({reply,language,recommendations,confirmActions,
        source:explanation || calls.length?'gemini':'fallback'})
    }
    return await bounded(run(),14000)
  } catch {
    console.warn('advisor: request unavailable')
    return simple(t('အချက်အလက်တွေကို မစစ်ဆေးနိုင်သေးပါ။ ခဏနေ ပြန်စမ်းပေးပါ။',
      'I could not verify your information right now. Please try again shortly.'))
  } finally {
    controller.abort()
    active--
  }
}
