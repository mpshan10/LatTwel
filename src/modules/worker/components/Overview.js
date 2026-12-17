'use client'
import {useDemo} from '../../../shared/components/DemoProvider'

export default function Overview() {
  const {state,setState,go,update,completed} = useDemo()
  const {profile,done,orders,posts,vendor} = state
  const next = !profile ? ['Create your profile','Profile'] : !profile.experienced && done.length < 3 ? ['Continue learning','Learn'] : ['Explore opportunities','Opportunities']
  return <> 
      <section className="hero"><div><p className="eyebrow">FLEXIBLE WORK · CROCHET</p><h1>Make time for<br/>what’s next.</h1><p>Practice crochet in short sessions and find flexible work that fits around your day.</p><button onClick={() => go(next[1])}>{next[0]} <span aria-hidden="true">↗</span></button></div><div className="art" aria-hidden="true"><i/><i/><i/><i/><b>✿</b></div></section>
      <div className="section-heading"><h2>Your pathway</h2><span>From practice to paid work</span></div>
      <div className="grid">{[['Learn at your pace','Set your availability and practice three crochet skills.','Learn','01'],['Find a matching order','See sample work with time and pay listed upfront.','Opportunities','02'],['Track your progress','See completed orders and simulated earnings.','Impact','03']].map(([title,copy,to,num]) => <button className="tile" key={to} onClick={() => go(to)}><span className="step">{num} <span aria-hidden="true">↗</span></span><strong>{title}</strong><span>{copy}</span></button>)}</div>
      <p className="muted">Designed for women and mothers fitting work around caregiving. The prototype explores whether short practice sessions can lead to a suitable order.</p>
     </>
}
