'use client'
import {useDemo} from '../../../shared/components/DemoProvider'
import {field} from '../../../shared/utils/forms'

export default function Profile() {
  const {state,setState,go,update,completed} = useDemo()
  const {profile,done,orders,posts,vendor} = state

  return <> <h1>Your profile</h1><section className="panel"><h2>Skill and availability</h2><form key={profile?.name ?? 'new'} onSubmit={event => field(event,data => setState({...state,profile:{name:data.get('name').trim(),minutes:Number(data.get('minutes')),experienced:data.get('experience') === 'yes'}}))}>
        <div className="form-grid"><label>Demo display name<input name="name" required pattern=".*\S.*" maxLength={40} defaultValue={profile?.name} placeholder="e.g. Thiri"/></label><label>Uninterrupted minutes per day<select name="minutes" defaultValue={profile?.minutes ?? 30}><option>15</option><option>20</option><option>30</option><option>45</option><option>60</option></select></label><label>Crochet experience<select name="experience" defaultValue={profile?.experienced ? 'yes' : 'no'}><option value="no">I’m learning</option><option value="yes">I can make a coaster</option></select></label></div>
        <p className="muted">Your time and experience are used to plan practice and check order fit.</p><button>Save profile and plan</button></form>{profile && <p role="status">Profile saved for {profile.name} · {profile.minutes} min/day</p>}</section><button onClick={() => go("Intelligence")}>View daily plan</button> </>
}
