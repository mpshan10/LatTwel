import test from 'node:test'
import assert from 'node:assert/strict'
import { AssistantRecommendationSchema, AssistantTurnResponseSchema } from '../src/types/assistant.ts'
import { canOpenPeer, matchingContext, historyFor, previewMatching } from '../src/components/assistant/recommendation-links.ts'

test('legacy assistant turns and all verified navigation families', () => {
  assert.ok(AssistantTurnResponseSchema.safeParse({reply:'ok'}).success)
  for (const [type,href] of Object.entries({skill:'/learn', course:'/learn/record', opportunity:'/opportunities/record', community:'/circle/home-care', peer:'/circle?peer=record'})) {
    const card = {type,id:'record',href,title:'Name',description:'Info',reason:'Why'}
    assert.ok(AssistantRecommendationSchema.safeParse(card).success)
    for (const bad of ['javascript:alert(1)','//bad','/circle/../admin','/learn/unrelated','/circle?peer=another']) {
      assert.equal(AssistantRecommendationSchema.safeParse({...card,href:bad}).success, false)
    }
  }
})

test('explicit opportunity context for check fit and follow-ups', () => {
  assert.deepEqual(matchingContext('abc'),{page:'opportunity-detail',focusTopic:'matching',opportunityId:'abc'})
  assert.deepEqual(matchingContext(),{page:'other',focusTopic:'matching'})
})

test('reject stale or opted-out peer links including declined requests', () => {
  const peer = {id:'b',peer_matching_enabled:true}
  const canOpen = (overrides={}) => canOpenPeer('b',{currentPeer:{id:'a'},peers:[peer],peerMatchingEnabled:true,partnerRequests:[],...overrides})
  assert.ok(canOpen())
  assert.equal(canOpen({peers:[]}), false)
  assert.equal(canOpen({currentPeer:peer}), false)
  assert.equal(canOpen({peerMatchingEnabled:false}), false)
  assert.equal(canOpen({peers:[{...peer,peer_matching_enabled:false}]}), false)
  assert.equal(canOpen({partnerRequests:[{sender_id:'a',recipient_id:'b',status:'declined'}]}), false)
})

test('matching context is private from other modes and bounded', () => {
  const turns = [{role:'user',text:'secret'},...Array.from({length:10},(_,i) => ({role:'assistant',text:i+'x'.repeat(2000),matching:true}))]
  assert.equal(historyFor(turns, matchingContext()).length,8)
  assert.equal(historyFor(turns, matchingContext())[0].text.length,1000)
  assert.deepEqual(historyFor(turns,{focusTopic:'rights',page:'other'}),[{role:'user',text:'secret'}])
  assert.deepEqual(historyFor(turns.slice(0,2), matchingContext()).map(m=>m.role),['assistant'])
})

test('preview matching respects the Circle toggle and fails closed on corrupt data', () => {
  assert.equal(previewMatching(null, undefined), true)
  assert.equal(previewMatching('{"peerMatchingEnabled":false}',true), false)
  assert.equal(previewMatching('{"peerMatchingEnabled":true}',false), true)
  assert.equal(previewMatching('invalid', true), false)
})
