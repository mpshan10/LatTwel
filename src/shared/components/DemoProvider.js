'use client'
import {createContext,useContext,useState} from 'react'
import Link from 'next/link'
import {usePathname,useRouter} from 'next/navigation'
import {advance} from '../../modules/matching/journey.mjs'
import {seed} from '../constants/demo.mjs'
const routes = {"Overview":"/","Profile":"/worker","Learn":"/learn","Intelligence":"/intelligence","Opportunities":"/opportunities","Applications":"/applications","Assignments":"/assignments","Circle":"/community","Impact":"/impact","Vendor studio":"/vendor"}
const tabs = [['Overview','⌂'],['Learn','▤'],['Opportunities','◇'],['Circle','◎'],['Impact','↗'],['Vendor studio','▣']].concat([['Profile','○'],['Intelligence','✦'],['Applications','▧'],['Assignments','✓']])
const DemoContext = createContext(null)
export const useDemo = () => useContext(DemoContext)
export default function DemoProvider({children}) {
  const router = useRouter()
  const pathname = usePathname()
  const page = Object.keys(routes).find(label => routes[label] === pathname)
  const [state,setState] = useState(seed)
  const go = label => router.push(routes[label])
  const update = (id,stage,note) => setState(current => advance(current,id,stage,note))
  const completed = state.orders.filter(order => order.stage === 4)
  return <DemoContext.Provider value={{state,setState,go,update,completed}}><div className="shell">
    <aside><Link className="brand" href="/">her<span>.</span></Link><p className="tagline">Potential to opportunity</p>
    <nav aria-label="Workspace">{tabs.map(([name,icon]) => <button key={name} aria-current={page === name ? 'page' : undefined} onClick={() => go(name)}><span aria-hidden="true">{icon}</span>{name}</button>)}</nav>
    <div className="aside-bottom"><small>HACKATHON PROTOTYPE</small><p>Sample data · session only</p><button className="quiet" onClick={() => {setState(seed);go('Overview')}}>Reset demo</button></div></aside>
    <main><header><span>HER WORKSPACE</span><span className="badge">● Demo mode</span></header>
{children}<footer>HER · From potential to opportunity</footer></main></div></DemoContext.Provider>
}
