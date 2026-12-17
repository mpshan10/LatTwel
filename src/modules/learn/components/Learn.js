'use client'
import {useDemo} from '../../../shared/components/DemoProvider'
import {lessons} from '../lessons.mjs'

export default function Learn() {
  const {state,setState,go,update,completed} = useDemo()
  const {profile,done,orders,posts,vendor} = state

  return <> <h1>Learn crochet</h1><p className="intro">Build a skill profile and practice in sessions that fit your day.</p>
      {!profile && <p><button onClick={() => go("Profile")}>Create your profile</button></p>}<section className="panel"><h2>Practice path · {done.length}/{lessons.length}</h2>{lessons.map(([title,copy],index) => <div className="row" key={title}><div><h3>{title}</h3><p>{copy}</p></div><button disabled={!profile || done.includes(index)} onClick={() => setState({...state,done:[...done,index]})}>{done.includes(index) ? 'Completed' : 'Mark complete'}</button></div>)}<button className="secondary" onClick={() => go('Opportunities')}>View opportunities ↗</button></section>
     </>
}
