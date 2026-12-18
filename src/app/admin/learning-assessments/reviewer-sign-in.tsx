'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/i18n/language-context'

export default function ReviewerSignIn() {
  const router = useRouter()
  const { t } = useLanguage()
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
        setError(t('ဝင်ရောက်မှု မအောင်မြင်ပါ သို့မဟုတ် ဤအကောင့်တွင် စစ်ဆေးခွင့် မရှိပါ။', 'Sign-in failed or this account lacks learning assessment permission.'))
        return
      }
      router.refresh()
    } finally {
      setBusy(false)
    }
  }}>
    <label className="block space-y-1.5 text-sm font-medium text-espresso-ink">{t('အီးမေးလ်', 'Email')}<Input name="email" type="email" autoComplete="username" required /></label>
    <label className="block space-y-1.5 text-sm font-medium text-espresso-ink">{t('စကားဝှက်', 'Password')}<Input name="password" type="password" autoComplete="current-password" required /></label>
    <Button variant="accent" disabled={busy}>{busy ? t('ဝင်ရောက်နေပါသည်...', 'Signing in...') : t('စီမံခန့်ခွဲသူအဖြစ် ဝင်ရောက်ရန်', 'Sign in as reviewer')}</Button>
    {error && <p role="alert" className="rounded-xl border border-brick-error/30 bg-petal-cream px-3 py-2 text-sm text-brick-error">{error}</p>}
  </form>
}

