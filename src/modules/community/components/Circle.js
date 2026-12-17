'use client'
import {useDemo} from '../../../shared/components/DemoProvider'
import {field} from '../../../shared/utils/forms'

export default function Circle() {
  const {state,setState,go,update,completed} = useDemo()
  const {profile,done,orders,posts,vendor} = state

  return <> <h1>HER Circle</h1><p className="intro">Share practice tips and encouragement. Use sample names and avoid personal details.</p><section className="panel"><form onSubmit={event => {field(event,data => {const body=data.get('body').trim();if(body) setState({...state,posts:[{id:crypto.randomUUID(),author:profile?.name ?? 'Demo member',body},...posts]})});event.currentTarget.reset()}}><label>Share a crochet tip<textarea name="body" required maxLength={300}/></label><button>Post to demo feed</button></form></section>{posts.map(post => <article className="panel" key={post.id}><strong>{post.author}</strong><p>{post.body}</p></article>)} </>
}
