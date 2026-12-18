import assert from 'node:assert/strict'
import test from 'node:test'
import { createAdvisorData } from '../src/lib/ai/advisor-data.ts'
import { randomUUID } from 'node:crypto'

const me = randomUUID(), moduleId = randomUUID()
const profile = {id:me, role:'worker', work_mode:'hybrid', daily_minutes:30, experienced:false, skill_goal:'crochet',
  skills:[], craft_interests:['embroidery'], is_work_ready:false, peer_matching_enabled:true}
const peer = { ...profile, id:randomUUID(), name:'May', joined_community_slugs:[], bio:'private', location:'private' }
const community = {id:randomUUID(),slug:'crochet',name_en:'Crochet',name_my:'Crochet',description_my:'',skill_slug:'crochet',category:'craft'}
function db(overrides={}, user=me) {
  const tables = {
    profiles:[profile], worker_module_progress:[{worker_id:me,module_id:moduleId,completed:true}],
    craft_skills:[{slug:'crochet',label:'Crochet',label_my:'',is_active:true}],craft_products:[],
    learning_modules:[{id:moduleId,skill:'crochet',summary:'Start',title:'Intro',duration_minutes:15,order_index:1,archived_at:null}],
    opportunities:[{id:randomUUID(),title:'Bag',description:'',skill_required:'crochet',quantity:1,pay_amount_mmk:30000,daily_minutes_needed:25,
      deadline_date:'2099-01-01',status:'open',material_provider:null,delivery_method:null,work_mode:'remote'}],
    communities:[community],community_memberships:[{worker_id:me,community_id:community.id}],
    worker_peer_directory:[peer],learning_partner_requests:[],...overrides
  }
  function query(table) {
    let rows=tables[table]
    assert.ok(rows,table)
    return {
      select(fields){assert.doesNotMatch(fields,/\*|bio|location|busy_hours|intro_note/);return this},
      eq(f,v){rows=rows.filter(r=>r[f]===v);return this},is(f,v){return this.eq(f,v)},
      neq(f,v){rows=rows.filter(r=>r[f]!==v);return this},
      gte(f,v){rows=rows.filter(r=>r[f]>=v);return this},
      in(f,vs){rows=rows.filter(r=>vs.includes(r[f]));return this},
      range(a,b){assert.ok(b-a<100);rows=rows.slice(a,b+1);return this},
      order(){return this},abortSignal(s){s.throwIfAborted();return this},
      then(resolve){return Promise.resolve(resolve({data:rows,error:null}))}
    }
  }
  return {auth:{getUser:async()=>({data:{user:user?{id:user}:null}})},from:query,rpc:query}
}
test('reject missing sessions, non-worker sessions and user overrides',async()=>{
  await assert.rejects(createAdvisorData(db({},null)))
  await assert.rejects(createAdvisorData(db({profiles:[{...profile,role:'vendor'}]})))
  const data=await createAdvisorData(db())
  for(const f of [data.learning,data.opportunities,data.communities,data.peers])await assert.rejects(f({userId:peer.id}))
})
test('scope progress, catalog, active opportunity, joined community and partner reads',async()=>{
  const data=await createAdvisorData(db({worker_module_progress:[
    {worker_id:me,module_id:moduleId,completed:true},{worker_id:peer.id,module_id:randomUUID(),completed:true}]}))
  assert.deepEqual(data.profile.completed,[moduleId])
  assert.equal((await data.learning({skill:'crochet'})).modules[0].id,moduleId)
  assert.equal((await data.opportunities({}))[0].title,'Bag')
  assert.equal((await data.opportunities({}))[0].pay_amount_mmk,30000)
  assert.deepEqual(await data.opportunities({id:randomUUID()}),[])
  assert.equal((await data.communities({}))[0].joined,true)
  const peers=await data.peers({skill:'crochet'})
  assert.equal(peers[0].id,peer.id)
  assert.doesNotMatch(JSON.stringify(peers),/private|daily_minutes|location/)
  assert.deepEqual(await data.peers({skill:'knitting'}),[])
})
test('both consent settings and previous declines are binding',async()=>{
  for (const rows of [{profiles:[{...profile,peer_matching_enabled:false}]},
    {worker_peer_directory:[{...peer,peer_matching_enabled:false}]},
    {learning_partner_requests:[{sender_id:peer.id,recipient_id:me,status:'declined'}]}]){
    assert.deepEqual(await (await createAdvisorData(db(rows))).peers({}),[])
  }
})
test('reject cancellation, malformed results, SQL, excessive pagination',async()=>{
  await assert.rejects(createAdvisorData(db(),AbortSignal.abort()))
  const data=await createAdvisorData(db({learning_modules:[{archived_at:null}]}))
  await assert.rejects(data.learning({}))
  await assert.rejects(data.opportunities({id:'select * from profiles'}))
  await assert.rejects(data.communities({page:999999}))
})

test('Supabase adapter emits scoped PostgREST requests and projects out private data',async()=>{
  const {createClient}=await import('@supabase/supabase-js')
  const paths=[]
  const client=createClient('https://example.invalid','test-only',{
    auth:{persistSession:false,autoRefreshToken:false},
    global:{fetch:async(url,init)=>{
      const {pathname,searchParams:q}=new URL(url)
      paths.push(pathname)
      assert.ok(Number(q.get('limit'))>0 && Number(q.get('limit'))<=100)
      assert.doesNotMatch(q.get('select'),/\*|intro_note|bio|location|busy_hours/)
      if (pathname.endsWith('/profiles')) {
        assert.equal(q.get('id'),'eq.'+me)
        return Response.json([profile])
      }
      if (pathname.endsWith('/rpc/worker_peer_directory')) {
        assert.equal(q.get('peer_matching_enabled'),'eq.true')
        assert.equal(q.get('id'),'neq.'+me)
        return Response.json([peer])
      }
      assert.equal(init.method,'GET')
      if (pathname.endsWith('/worker_module_progress')) assert.equal(q.get('worker_id'),'eq.'+me)
      return Response.json([])
    }}
  })
  client.auth.getUser=async()=>({data:{user:{id:me}}})
  const service=await createAdvisorData(client)
  const [peers]=await Promise.all([service.peers(),service.learning(),service.opportunities()])
  assert.equal(peers[0].id,peer.id)
  assert.doesNotMatch(JSON.stringify(peers),/private|daily_minutes|location/)
  assert.ok(paths.includes('/rest/v1/rpc/worker_peer_directory'))
})

test('progress failure does not disable community discovery; invalid compensation fails closed',async()=>{
  const data = await createAdvisorData(db({worker_module_progress:[{worker_id:me,completed:true,module_id:'bad'}]}))
  assert.equal(data.profile.progressUnavailable,true)
  assert.equal((await data.communities())[0].id,community.id)
  const [opp]=await data.opportunities()
  const bad=await createAdvisorData(db({opportunities:[{...opp,status:'open',pay_amount_mmk:-1}]}))
  await assert.rejects(bad.opportunities())
})

test('interrupted session lookup and failing relationship reads fail closed',async()=>{
  const stalled = db()
  stalled.auth.getUser = () => new Promise(()=>{})
  const controller = new AbortController()
  const waiting = createAdvisorData(stalled,controller.signal)
  controller.abort()
  await assert.rejects(waiting)
  const failed = db()
  const query = failed.from
  failed.from = table => {
    const chain = query(table)
    if (table === 'learning_partner_requests') {
      chain.then = resolve => resolve({error:{message:'private'},data:[]})
    }
    return chain
  }
  const authenticated = await createAdvisorData(failed)
  await assert.rejects(authenticated.peers(),{message:'Advisor read failed'})
})

test('application confirmation checks the verified worker and exact opportunity',async()=>{
  const job = randomUUID(), other = randomUUID()
  const data=await createAdvisorData(db({applications:[
    {opportunity_id:job,worker_id:me},{opportunity_id:other,worker_id:peer.id}
  ]}))
  assert.equal(await data.hasApplied(job),true)
  assert.equal(await data.hasApplied(other),false)
  await assert.rejects(data.hasApplied({id:job,userId:peer.id}))
})
