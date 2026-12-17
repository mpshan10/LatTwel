import { lessons } from '../learn/lessons.mjs'
export const stages = ['Open','Applied','Assigned','Submitted','Completed']
export function eligible(profile, done, order) {
  return Boolean(profile && (profile.experienced || done.length === lessons.length) && profile.minutes >= order.minutes)
}
export function advance(state, id, stage, note = '') {
  return {...state, orders:state.orders.map(order => {
    if(order.id !== id || stage !== order.stage + 1 || stage >= stages.length) return order
    if(stage === 1 && !eligible(state.profile,state.done,order)) return order
    if(stage === 3 && !note.trim()) return order
    return {...order,stage,note:stage === 3 ? note.trim() : order.note}
  })}
}
