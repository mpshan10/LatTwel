import type { AdvisorData } from './advisor-data.ts'
import type { AssistantRecommendation } from '../../types/assistant.ts'
import { communityDescription, communityLabel } from '../circle/catalog.ts'

export interface AdvisorInput {
  intent:'discovery'|'opportunity'|'lesson'|'community'|'peer'
  text:string
  language:'my'|'en'
  history?:{role:'user'|'assistant';text:string}[]
  skill?:string
  minutes?:number
  opportunityId?:string
  profile:AdvisorData['profile']
  learning?:Awaited<ReturnType<AdvisorData['learning']>>
  opportunities?:Awaited<ReturnType<AdvisorData['opportunities']>>
  communities?:Awaited<ReturnType<AdvisorData['communities']>>
  peers?:Awaited<ReturnType<AdvisorData['peers']>>
}
type Translate=(my:string,en:string)=>string

function social(input:AdvisorInput,t:Translate,cards:AssistantRecommendation[]) {
  const {intent,profile,skill,text,language}=input
  const family=/parent|children|household|family|housewi|caregiv|balance|မိသားစု|အိမ်မှု|ကလေး/i.test(text)
  const career=/income|career|business|financ|pricing|job|work|ရောင်း|ငွေ|အလုပ်/i.test(text)
  const social=/lonely|alone|isolat|encourag|experience|support|friend|learning|talk|အထီးကျန်|အားပေး|သူငယ်ချင်း|စကားပြော/i.test(text)
  const warning=family || /health|anxi|depress|stress|စိတ်|ကျန်းမာ/.test(text) ?
    t(' အချင်းချင်း အားပေးနိုင်ပေမဲ့ ကျွမ်းကျင်သူရဲ့ အကူအညီကို အစားမထိုးနိုင်ပါ။',' Peer support cannot replace qualified professional help.') : ''
  if (intent==='peer' && !profile.peer_matching_enabled)
    return t('လေ့လာဖော် ရှာလိုပါက Circle တွင် ကိုက်ညီသူရှာဖွေမှုကို ဖွင့်ပါ။','Enable peer matching in Circle if you want suggestions.')
  if (intent==='peer' && !family) {
    const interests=skill?[skill]:[profile.skill_goal,...profile.skills,...profile.craft_interests]
    for (const p of input.peers??[]) {
      const common=interests.find(i=>[p.skill_goal,...p.skills,...p.craft_interests].some(s=>s.toLowerCase()===i.toLowerCase()))
      if (!common || !p.name.trim()) continue
      const known=p.skills.some(s=>s.toLowerCase()===common.toLowerCase())
      if (!known && /experience|expert|အတွေ့အကြုံ/.test(text)) continue
      cards.push({type:'peer',id:p.id,title:p.name,href:'/circle?peer='+p.id,
        description:t('စကားစတင်ရန် ဖွင့်ကြည့်ပါ။','Open a conversation when you are ready.'),
        reason:known?t('ရှာနေတဲ့ပညာကို သူ့ကျွမ်းကျင်မှုစာရင်းမှာ ဖော်ပြထားပါတယ်။','Their listed skills include '+common+'.'):
          t('စိတ်ဝင်စားတဲ့ လက်မှုပညာ တူပါတယ်။','You share an interest in '+common+'.')})
      if (cards.length===3) break
    }
    return cards.length?t('ကိုက်ညီတဲ့ လေ့လာဖော်တွေပါ။ မက်ဆေ့ချ် မပို့ရသေးပါ။','These learners match your interests. No messages have been sent.'):
      t('ကိုက်ညီတဲ့ လေ့လာဖော် မတွေ့သေးပါ။ Circle မှာ ဆက်ရှာနိုင်ပါတယ်။','No matching opt-in learner was found in these results. Try Circle or a different skill.')
  }

  let ranked=(input.communities??[]).map(c=>{
    const topic=[c.name_en,c.name_my,c.description_my,c.slug].join(' ')
    const fit=family ? /parent|family|child|caregiv|အိမ်မှု|မိသားစု|ကလေး/i.test(topic)
      : skill ? c.skill_slug===skill || topic.toLowerCase().includes(skill)
      : career ? /first-opportunity|career|pricing|အလုပ်အကိုင်|ဈေးနှုန်း/i.test(topic)
      : social ? c.slug==='general-lounge' || /encourag|အားပေး/i.test(topic)
      : text.toLowerCase().split(/\s+/).some(word=>word.length>=4 && !/^(community|group|circle|about|where|discuss|find|have|with|want|there|that|other|women|communities)$/.test(word) && topic.toLowerCase().includes(word))
    return {c,score:fit?2+Number(c.joined):0}
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score)
  if (family && !ranked.some(({c})=>c.slug==='caregiving-balance')) {
    const caregiving=(input.communities??[]).find(c=>c.slug==='caregiving-balance')
    if (caregiving) ranked=[{c:caregiving,score:3},...ranked]
  }
  for(const {c} of ranked.slice(0,3)) {
    const group={...c,accent_color:'',icon_name:'',sort_order:0}
    const reason=family?t('မိသားစုတာဝန်နဲ့ အချိန်ခွဲဝေပုံတွေ မျှဝေနိုင်ပါတယ်။','Discuss caregiving and balancing responsibilities here.')
      :skill?t('သင်ယူနေတဲ့ လက်မှုပညာနဲ့ ကိုက်ညီပါတယ်။','This group covers the craft you asked about.')
      :career?t('အလုပ်ရှာဖွေမှု အတွေ့အကြုံတွေ ဖလှယ်နိုင်ပါတယ်။','Compare experiences with work and pricing.')
      :t('အတွေ့အကြုံ မျှဝေပြီး အားပေးစကား ပြောနိုင်ပါတယ်။','Share experiences and ask others for encouragement.')
    cards.push({type:'community',id:c.id,title:communityLabel(group,language),
      href:'/circle/'+c.slug,description:communityDescription(group,language),reason})
  }
  return (cards.length?t('ရင်ဖွင့်ချင်တာ နားလည်ပါတယ်။ ကိုယ်ရေးအချက်အလက် မဖော်ပြဘဲ ဒီနေရာမှာ စမေးကြည့်နိုင်ပါတယ်။','It makes sense to want support. You can start here without sharing private details.')
    :t('ကိုက်ညီတဲ့ အသိုင်းအဝိုင်းကို မတွေ့သေးပါ။ အခြားခေါင်းစဉ်နဲ့ ရှာကြည့်ပါ။','No relevant community was found in these results. Try another topic.'))+warning
}

function lesson(input:AdvisorInput, skill:string, minutes:number,t:Translate) {
  const {text,history=[]}=input
  const last=history.filter(m=>m.role==='assistant').at(-1)?.text
  const embroidery=skill==='embroidery'
  const check=embroidery?t('အထည် ပြန့်ပြီး မတွန့်အောင် ချည်ကို ဖွဖွဆွဲပါ။','Pull gently so the fabric stays flat without puckering.')
    :t('အရင်ဆုံး နမူနာသေးသေးလုပ်ပြီး ညီညာမှု စစ်ပါ။','Make a small sample first and check it for consistency.')
  if (last?.includes('A)') && last.includes('B)')) {
    if (/^(a\b|က\b|အေ)|answer.{0,8}\ba\b/i.test(text.trim())) return t('မှန်ပါတယ်။ ','Correct. ')+check
    if (/^(b\b|ခ|ဘီ)|answer.{0,8}\bb\b/i.test(text.trim())) return t('ထပ်စမ်းကြည့်ပါ။ ','Try again. ')+check
  }
  if (/quiz|test me|မေးခွန်း|စစ်မေး/i.test(text)) return embroidery?
    t('အထည်မတွန့်အောင် ဘယ်လိုလုပ်မလဲ။ A) ချည်ကို ဖွဖွဆွဲမယ် B) အတင်းဆွဲမယ်။ A သို့ B ဖြေပါ။','How do you prevent puckering? A) Pull gently. B) Pull as hard as possible. Reply A or B.'):
    t('ဘယ်က စသင့်သလဲ။ A) နမူနာငယ် B) အော်ဒါအကြီး။','What should you start with? A) A small sample. B) A large order.')
  if (/simpl|understand|again|နားမလည်|လွယ်လွယ်/i.test(text))
    return embroidery?t('စက္ကူပေါ်က မျဉ်းပြတ်လေးတွေလို တစ်ချက်ချင်း ချုပ်ကြည့်ပါ။','Imagine a dotted line. Each dash is one stitch. Leave a small gap, then repeat.'):check
  const step=embroidery?t('အဝတ်စပေါ် မျဉ်းတိုဆွဲပါ။ အောက်မှ အပ်ထိုးတင်ပြီး အနည်းငယ်ခွာ၍ ပြန်ထိုးချပါ။ အကွာအဝေးညီညီ ငါးချက်ချုပ်ပါ။','Draw a line on scrap cloth. Bring the threaded needle up from below, then down a short distance ahead. Repeat for five evenly spaced running stitches.')
    :skill==='knitting'?t('ငါးကွင်းတင်ပြီး တစ်တန်းချင်း ထိုးပါ။ တစ်တန်းပြီးတိုင်း ကွင်းရေတွက်ပါ။','Cast on five stitches. Knit each row and count the loops after every row.')
    :skill==='crochet'?t('ချည်ကွင်းလုပ်ပြီး ချိတ်နဲ့ချည်ကို ကွင်းထဲ ဆွဲထုတ်ပါ။ ဆယ်ကွင်းဆက်ထိုးပါ။','Start with a slip knot. Yarn over and draw through the loop. Repeat for ten chain stitches.')
    :t('ပထမသင်ခန်းစာရဲ့ အဆင့်တစ်ခုကို ရွေးပြီး နှစ်ကြိမ် လေ့ကျင့်ပါ။','Choose one step from a beginner demonstration and repeat it twice.')
  const advanced=input.profile.skills.includes(skill) || input.learning?.modules.some(m=>m.skill===skill && input.profile.completed.includes(m.id))
  return t('လေ့ကျင့်ခန်း ('+Math.min(15,minutes)+' မိနစ်) ','Practice ('+Math.min(15,minutes)+' min). ')+step+' '+check+' '+
    (advanced?t('နောက်တစ်ကြိမ် အရွယ်ပြောင်းပြီး နှိုင်းယှဉ်ပါ။','Change the scale and compare both samples.'):t('ဘယ်အဆင့် ခက်သလဲ ပြောပြပါ။','Which step felt difficult?'))
}

export function advisorResponse(input:AdvisorInput) {
  const {intent,language,profile,learning,skill,text}=input
  const t:Translate=(my,en)=>language==='my'?my:en
  const recommendations:AssistantRecommendation[]=[]
  if (intent==='community'||intent==='peer')
    return {reply:social(input,t,recommendations),recommendations}
  const lines:string[]=[]
  const minutes=Math.max(1,input.minutes??profile.daily_minutes)
  const jobs=(input.opportunities??[]).filter(o=>input.opportunityId?o.id===input.opportunityId:!skill || o.skill_required===skill)
  const known=(key:string)=>profile.skills.some(s=>s.toLowerCase()===key.toLowerCase())
  const preferred=(key:string)=>profile.skill_goal===key || profile.craft_interests.includes(key)
  const modules=learning?.modules??[]
  const score=(key:string)=>Number(preferred(key))*4+Number(known(key))*2+
    Number(jobs.some(j=>j.skill_required===key && j.daily_minutes_needed<=minutes))*3+
    Number(modules.some(m=>m.skill===key && m.duration_minutes<=minutes))
  const label=(key:string)=>{
    const item=learning?.skills.find(s=>s.slug===key)
    return item?t(item.label_my,item.label):key
  }
  const ranked=[...new Set(modules.map(m=>m.skill))].sort((a,b)=>score(b)-score(a))
  const eligible=(o:typeof jobs[number])=>profile.is_work_ready && profile.skills.includes(o.skill_required) &&
    profile.daily_minutes>=o.daily_minutes_needed
  jobs.sort((a,b)=>Number(eligible(b))-Number(eligible(a)) || score(b.skill_required)-score(a.skill_required))
  const job=jobs[0]
  if (intent==='opportunity' && !job && !/work.ready/i.test(text)) {
    return {reply:t('ကိုက်ညီတဲ့ အလုပ် မတွေ့သေးပါ။ အခြားပညာနဲ့ ရှာကြည့်ပါ။','No matching open opportunity was found in these results. Try a different skill.'),recommendations}
  }
  const key=skill || (intent==='opportunity'?job?.skill_required:undefined) || ranked[0] || profile.skill_goal
  const path=modules.filter(m=>m.skill===key).sort((a,b)=>a.order_index-b.order_index)
  const remaining=path.filter(m=>!profile.completed.includes(m.id))
  const days=Math.ceil(remaining.reduce((sum,m)=>sum+m.duration_minutes,0)/minutes)
  const weekly=/week|အပတ်|တစ်ပတ်/i.test(text)
  const planning=weekly || /plan|roadmap|အစီအစဉ်/i.test(text)
  if (intent==='opportunity' && job) {
    const gap=Math.max(0,job.daily_minutes_needed-profile.daily_minutes)
    lines.push(job.title+' · '+label(job.skill_required)+' · '+job.daily_minutes_needed+t(' မိနစ်/နေ့',' min/day'))
    lines.push(eligible(job)?t('လက်ရှိ မှတ်တမ်းအရ အခြေခံသတ်မှတ်ချက် ကိုက်ညီပါတယ်။','Your profile meets the basic skill, readiness and time checks.'):
      t('သတ်မှတ်ချက် မပြည့်သေးပါ။ ','Not yet eligible. ')+[
        !known(job.skill_required) && t('လိုအပ်တဲ့ပညာ ','Missing skill: ')+label(job.skill_required),
        !profile.is_work_ready && t('အလုပ်အတွက် အဆင်သင့်ဖြစ်ကြောင်း စစ်ဆေးရန်လိုသည်။','Work-Ready assessment needed.'),
        gap>0 && t('တစ်နေ့ '+gap+' မိနစ် ထပ်လိုပါတယ်။','Your profile is short by '+gap+' min/day.'),
      ].filter(Boolean).join(' '))
  }
  if (intent==='discovery') {
    if (ranked.length && (!skill || path.length)) lines.push(
      t('တစ်နေ့ '+minutes+' မိနစ်နဲ့ '+label(key)+' ကို စမ်းကြည့်ပါ။','With '+minutes+' minutes a day, try '+label(key)+'.'))
    for (const candidate of (skill?[skill]:ranked).slice(0,2)) {
      const category=learning?.skills.find(s=>s.slug===candidate)
      if (!category) continue
      const products=learning?.products.filter(p=>p.skill_slug===candidate).slice(0,3).map(p=>p.title)??[]
      recommendations.push({type:'skill',id:candidate,title:label(candidate),href:'/learn',
        description:products.join(' · ') || t('လက်မှုပညာ','Handmade craft'),
        reason:preferred(candidate)?t('စိတ်ဝင်စားမှုနဲ့ ကိုက်ညီပါတယ်။','Matches your stated interests.'):
          known(candidate)?t('သိထားတဲ့ပညာကို ဆက်လေ့ကျင့်ပါ။','Builds on a skill you listed.'):
          t('အချိန်တိုတို ခွဲလေ့ကျင့်နိုင်ပါတယ်။','Practise in short sessions.')})
    }
  }
  if (!path.length) {
    lines.push(t('ဒီပညာအတွက် သင်ခန်းစာ မတွေ့သေးပါ။ အောက်ပါအချက်တွေက ယေဘုယျ အကြံပြုချက်တွေပါ။','No matching platform lesson was found. General guidance only.'))
  } else if (!remaining.length) {
    lines.push(t('တွေ့ရှိတဲ့ သင်ခန်းစာတွေ ပြီးထားပါတယ်။ နမူနာလက်ရာ ပြင်ဆင်ပါ။','You completed the listed lessons. Prepare a sample for review.'))
  } else if (planning || intent!=='lesson') {
    lines.push(t('တစ်နေ့ '+minutes+' မိနစ် လေ့လာရင် '+days+' ရက်ခန့် လိုပါမယ်။',
      'Allow about '+days+' days at '+minutes+' min/day for the remaining lessons.'))
    if (intent==='opportunity' && job && Date.now()+days*86400000>Date.parse(job.deadline_date+'T23:59:59+06:30'))
      lines.push(t('သတ်မှတ်ရက် မမီနိုင်ပါ။ နောက်အလုပ်အတွက် လေ့ကျင့်ပါ။','The plan may run past the deadline. Practise for a later opening.'))
  }
  if (planning && remaining.length) {
    let elapsed=0
    for (const m of remaining.slice(0,5)) {
      const unit=minutes*(weekly?7:1)
      const begin=Math.floor(elapsed/unit)+1
      elapsed+=m.duration_minutes
      const end=Math.ceil(elapsed/unit)
      lines.push((weekly?t('အပတ် ','Week '):t('နေ့ ','Day '))+begin+(end>begin?'–'+end:'')+' · '+m.title)
    }
  } else if (intent==='lesson' || !path.length) lines.push(lesson(input,key,minutes,t))
  if (intent==='opportunity' || planning) lines.push(t('နမူနာပြုလုပ်ပြီး လိုအပ်ချက်နဲ့ တိုက်စစ်ပါ။','Make a sample, then compare it with the requirements.'))
  for (const m of (remaining.length?remaining:path).slice(0,3)) {
    recommendations.push({type:'course',id:m.id,title:m.title,href:'/learn/'+m.id,
      description:m.duration_minutes+t(' မိနစ်',' minutes'),
      reason:profile.completed.includes(m.id)?t('ပြန်လေ့ကျင့်ရန်','Review a completed lesson.'):t('လိုအပ်တဲ့ပညာကို အဆင့်လိုက် လေ့လာရန်','Work through this skill in sequence.')})
  }
  for (const o of jobs.slice(0,3)) {
    const terms=[label(o.skill_required),o.quantity+t(' ခု',' units'),o.deadline_date,
      o.material_provider && (o.material_provider==='worker'?t('ပစ္စည်း ကိုယ်တိုင်စီစဉ်ရန်','Supply materials'):t('လုပ်ငန်းရှင် ပစ္စည်းပေးမည်','Vendor supplies materials')),
      o.delivery_method && (o.delivery_method==='worker_delivery'?t('ကိုယ်တိုင်ပို့ရန်','Worker delivers'):t('လုပ်ငန်းရှင် လာယူမည်','Vendor collects'))]
    recommendations.push({type:'opportunity',id:o.id,title:o.title,href:'/opportunities/'+o.id,
      description:terms.filter(Boolean).join(' · ')+' — '+o.description,
      reason:eligible(o)?t('အခြေခံ သတ်မှတ်ချက် ကိုက်ညီသည်။','Meets basic profile requirements.'):
        t('လေ့ကျင့်ရန် ရည်မှန်းချက်။ တစ်နေ့ '+o.daily_minutes_needed+' မိနစ် လိုသည်။','Practice target requiring '+o.daily_minutes_needed+' min/day.')})
  }
  if (intent==='discovery' && !jobs.length) lines.push(t('ကိုက်ညီတဲ့ အလုပ် မတွေ့သေးပါ။','No matching open work found in these results.'))
  if (jobs.length) lines.push(t('အလုပ်ရရှိမှုနှင့် ဝင်ငွေကို အာမမခံပါ။','Selection and income are not guaranteed.'))
  if (input.communities?.length && intent==='discovery') social({...input,skill:key},t,recommendations)
  return {reply:lines.join('\n'),recommendations}
}
