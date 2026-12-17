'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'

export default function ReviewerSignIn() {
  const router = useRouter()
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  return <form className="max-w-md space-y-3" onSubmit={async event => {
    event.preventDefault()
    const client = createBrowserSupabaseClient()
    if (!client) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const { data,error } = await client.auth.signInWithPassword({ email:String(form.get('email')), password:String(form.get('password')) })
      if (error || data.user?.app_metadata?.learning_assessor !== true) {
        if (!error) await client.auth.signOut()
        setError('Sign-in failed or this account lacks learning assessment permission.')
        return
      }
      router.refresh()
    } finally {
      setBusy(false)
    }
  }}>
    <label className="block space-y-2 text-sm">အီးမေးလ်<Input name="email" type="email" autoComplete="username" required /></label>
    <label className="block space-y-2 text-sm">စကားဝှက်<Input name="password" type="password" autoComplete="current-password" required /></label>
    <Button variant="accent" disabled={busy}>{busy ? 'ဝင်ရောက်နေပါသည်...' : 'စီမံခန့်ခွဲသူအဖြစ် ဝင်ရောက်ရန်'}</Button>
    {error && <p role="alert">{error}</p>}
  </form>
}

