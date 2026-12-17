import { lessons } from '../learn/lessons.mjs'
export function schedule(profile,done) {
  if (!profile) return []
  const sessions = []
  for (const [index,[title,,length]] of lessons.entries()) {
    if(done.includes(index)) continue
    for(let remaining = length; remaining > 0; remaining -= profile.minutes) {
      sessions.push({title,minutes:Math.min(remaining,profile.minutes)})
    }
  }
  return sessions
}

