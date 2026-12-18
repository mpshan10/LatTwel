import { advisorResponse } from '../src/lib/ai/advisor-response.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_COMMUNITIES } from '../src/lib/circle/catalog.ts'

const profile={skill_goal:'embroidery',skills:[],craft_interests:[],experienced:false,daily_minutes:30,completed:['1'],peer_matching_enabled:true}
const learning={skills:[{slug:'embroidery',label:'Embroidery',label_my:'ပန်းထိုး'}],products:[],modules:['1','2'].map(id=>({id,title:'Lesson '+id,skill:'embroidery',duration_minutes:45,summary:'Practice',order_index:Number(id)}))}
const job={id:'x',title:'A real order',description:'Match size exactly',skill_required:'embroidery',daily_minutes_needed:60,deadline_date:'2099-12-12',quantity:3}
const ask=(text,opts={})=>advisorResponse({intent:'lesson',language:'en',profile,learning,skill:'embroidery',text,...opts})
test('remaining modules set the roadmap, never mark mastery',()=>{
 const a=ask('qualify',{intent:'opportunity',opportunityId:'x',opportunities:[job]})
 assert.match(a.reply,/2 days/)
 assert.match(a.reply,/30/)
 assert.ok(a.recommendations.some(c=>c.id==='2'))
 assert.ok(!a.recommendations.some(c=>c.id==='1'))
 assert.match(a.reply,/missing|not yet/i)
})
test('no opportunity invention or unsupported courses',()=>{
 assert.equal(ask('jobs',{intent:'opportunity',opportunities:[]}).recommendations.length,0)
 const a=ask('teach me knitting',{skill:'knitting',learning:{skills:[],products:[],modules:[]}})
 assert.match(a.reply,/general/i)
 assert.equal(a.recommendations.length,0)
})
test('quiz, corrections, simpler lesson, weekly plan',()=>{
 const quiz=ask('Quiz me')
 assert.match(quiz.reply,/A\)/)
 const history=[{role:'assistant',text:quiz.reply}]
 assert.match(ask('A',{history}).reply,/correct/i)
 assert.match(ask('B',{history}).reply,/try again/i)
 assert.notEqual(ask('explain simpler').reply,ask('teach me').reply)
 assert.match(ask('weekly plan').reply,/week/i)
})
test('family support does not surface unrelated craft communities',()=>{
 const a=ask('family',{intent:'community',skill:undefined,communities:DEFAULT_COMMUNITIES})
 assert.deepEqual(a.recommendations.map(c=>c.href),['/circle/caregiving-balance'])
 assert.match(a.reply,/professional/i)
 assert.equal(ask('parenting',{intent:'community',skill:undefined,communities:DEFAULT_COMMUNITIES.slice(0,2)}).recommendations.length,0)
})
test('requested craft is mandatory for peers; preserve their name only',()=>{
 const peers=[{id:'abc',name:'မေ',skills:['embroidery'],craft_interests:[],skill_goal:'crochet',bio:'PRIVATE',joined_community_slugs:[]}]
 const a=ask('partner',{intent:'peer',peers})
 assert.equal(a.recommendations[0].title,'မေ')
 assert.doesNotMatch(JSON.stringify(a),/PRIVATE/)
 assert.equal(ask('partner',{intent:'peer',peers,skill:'knitting'}).recommendations.length,0)
})
