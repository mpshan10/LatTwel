import './style.css'
import DemoProvider from '../shared/components/DemoProvider'
export const metadata = {title:'HER | From potential to opportunity', description:'A practical path from crochet practice to flexible work.'}
export default function Layout({children}) {
  return <html lang="en"><body><DemoProvider>{children}</DemoProvider></body></html>
}
