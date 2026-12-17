'use client'
import {useDemo} from '../../../shared/components/DemoProvider'
import {mmk} from '../../../shared/utils/currency'

export default function Impact() {
  const {state,setState,go,update,completed} = useDemo()
  const {profile,done,orders,posts,vendor} = state

  return <> <h1>HER Impact</h1><p className="intro">Outcomes from this demo session. All earnings are simulated.</p><div className="grid">{[['Work-ready profiles',Number(Boolean(profile && (profile.experienced || done.length === 3)))],['Completed orders',completed.length],['Simulated earnings',mmk(completed.reduce((sum,order) => sum+order.pay,0))]].map(([label,value]) => <section className="panel metric" key={label}><strong>{value}</strong><p>{label}</p></section>)}</div><section className="panel"><h2>Completed work</h2>{completed.length ? completed.map(order => <p key={order.id}>{order.title} · {mmk(order.pay)}</p>) : <p>Approved orders will appear here.</p>}</section> </>
}
