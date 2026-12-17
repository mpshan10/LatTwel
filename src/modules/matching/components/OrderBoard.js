'use client'
import {useDemo} from '../../../shared/components/DemoProvider'
import {eligible,stages} from '../journey.mjs'
import {field} from '../../../shared/utils/forms'
import {mmk} from '../../../shared/utils/currency'

export default function OrderBoard({title,filter}) {
  const {state,setState,go,update,completed} = useDemo()
  const {profile,done,orders,posts,vendor} = state
  const isVendor = title === "Vendor studio"
  const visibleOrders = orders.filter(order => filter === "applied" ? order.stage === 1 : filter === "assigned" ? order.stage >= 2 : true)

  return <> <h1>{title}</h1><p className="intro">{isVendor ? 'Publish a sample crochet order and manage its fulfillment.' : 'Browse sample crochet orders and see how they fit your profile.'}</p>
      {isVendor && <section className="panel"><h2>{vendor ? 'Create a production request' : 'Register a demo vendor'}</h2>{!vendor ? <form onSubmit={event => field(event,data => setState({...state,vendor:data.get('vendor').trim()}))}><label>Business name<input name="vendor" required pattern=".*\S.*" maxLength={60}/></label><button>Register vendor</button></form> : <form onSubmit={event => {field(event,data => setState({...state,orders:[...orders,{id:crypto.randomUUID(),vendor,title:data.get('title').trim(),qty:Number(data.get('qty')),pay:Number(data.get('pay')),minutes:Number(data.get('minutes')),stage:0}]}));event.currentTarget.reset()}}><div className="form-grid"><label>Order title<input name="title" required pattern=".*\S.*" maxLength={80}/></label><label>Pieces<input name="qty" type="number" min="1" max="999" required/></label><label>Total pay (MMK)<input name="pay" type="number" min="1" max="100000000" required/></label><label>Daily time needed (min)<input name="minutes" type="number" min="1" max="60" required/></label></div><button>Publish sample order</button></form>}</section>}
      {!visibleOrders.length && <p>No {title.toLowerCase()} yet. <button onClick={() => go("Opportunities")}>Browse orders</button></p>}
      {visibleOrders.map(order => {const match = eligible(profile,done,order)
        return <section className="panel" key={order.id}><div className="order-top"><span className="eyebrow">{order.vendor} · SAMPLE</span><span className="badge" role="status">{stages[order.stage]}</span></div><h2>{order.title}</h2><p>{order.qty} pieces · {order.minutes} min/day · <strong>{mmk(order.pay)}</strong> total</p>
        {!isVendor && order.stage === 0 && <><p className="muted">{match ? 'Matches your crochet readiness and availability.' : !profile ? 'Create a profile to check your match.' : profile.minutes < order.minutes ? 'This order requires more daily time than your profile allows.' : 'Complete the practice path to qualify.'}</p><button disabled={!match} onClick={() => update(order.id,1)}>Apply for order</button></>}
        {!isVendor && order.stage === 1 && <p>Application received. Check back after the demo vendor assigns the work.</p>}
        {!isVendor && order.stage === 2 && <form onSubmit={event => field(event,data => update(order.id,3,data.get('note')))}><label>Completion notes<textarea name="note" placeholder="Describe the completed pieces" required maxLength={500}/></label><button>Submit work</button></form>}
        {order.note && <p className="note">Submission · {order.note}</p>}
        {isVendor && order.stage === 1 && <button onClick={() => update(order.id,2)}>Assign to {profile?.name}</button>}
        {isVendor && order.stage === 3 && <button onClick={() => update(order.id,4)}>Approve and record demo earnings</button>}
        {order.stage === 4 && <p>Completed · {mmk(order.pay)} simulated earnings</p>}</section>})}
     </>
}
