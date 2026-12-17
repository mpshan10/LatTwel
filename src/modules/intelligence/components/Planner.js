'use client'
import {useDemo} from '../../../shared/components/DemoProvider'
import {schedule} from '../schedule.mjs'

export default function Planner() {
  const {state,setState,go,update,completed} = useDemo()
  const {profile,done,orders,posts,vendor} = state

  return <> <h1>HER Intelligence</h1>{profile ? <section className="panel"><h2>Daily practice plan</h2><p className="muted">Simulated AI · Rule-based schedule using your available minutes.</p><ol>{schedule(profile,done).map((item,index) => <li key={index}>Day {index+1} · {item.title} · {item.minutes} min</li>)}</ol>{done.length === 3 && <p>All practice complete. Your profile is ready to match.</p>}</section> : <p>Create a profile to generate your plan.</p>}<button onClick={() => go(profile ? "Learn" : "Profile")}>{profile ? "Go to practice" : "Create profile"}</button> </>
}
