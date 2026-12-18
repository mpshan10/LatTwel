'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/i18n/language-context'

export function WorkerAvatar({ workerId, name, live }: { workerId: string; name: string; live: boolean }) {
  const { t } = useLanguage()
  const input = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const key = 'her_demo_avatar:' + workerId
  useEffect(() => {
    let active = true
    if (!live) {
      setUrl(sessionStorage.getItem(key) ?? '')
      return
    }
    const client = createBrowserSupabaseClient()
    if (!client) return
    void client.from('profiles').select('avatar_path').eq('id', workerId).maybeSingle().then(async ({ data }) => {
      if (!data?.avatar_path) return
      const signed = await client.storage.from('worker-avatars').createSignedUrl(data.avatar_path, 3600)
      if (active) setUrl(signed.data?.signedUrl ?? '')
    })
    return () => { active = false }
  }, [workerId, live, key])

  async function upload(file: File) {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size < 1 || file.size > 2097152) {
      setMessage(t('2 MB အထိ JPG, PNG သို့မဟုတ် WebP ပုံကို ရွေးချယ်ပါ။', 'Choose a JPG, PNG or WebP image up to 2 MB.')); return
    }
    setBusy(true); setMessage('')
    try {
      if (live) {
        const client = createBrowserSupabaseClient()
        if (!client) throw new Error()
        const path = workerId + '/' + crypto.randomUUID()
        const result = await client.storage.from('worker-avatars').upload(path, file, { contentType: file.type })
        if (result.error) throw new Error()
        const saved = await client.rpc('set_worker_avatar', { image: path })
        if (saved.error) throw new Error()
        const signed = await client.storage.from('worker-avatars').createSignedUrl(path, 3600)
        setUrl(signed.data?.signedUrl ?? '')
      } else {
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result))
          reader.onerror = reject
          reader.readAsDataURL(file)
        })
        sessionStorage.setItem(key, data)
        setUrl(data)
      }
      window.dispatchEvent(new Event('her-avatar-updated'))
      setMessage(t('ပရိုဖိုင်ပုံ ပြောင်းလဲပြီးပါပြီ။', 'Profile picture updated.'))
    } catch { setMessage(t('ပရိုဖိုင်ပုံ သိမ်းဆည်း၍မရပါ။', 'Could not save the profile picture.')) }
    finally { setBusy(false); if (input.current) input.current.value = '' }
  }

  async function remove() {
    setBusy(true); setMessage('')
    try {
      if (live) {
        const client = createBrowserSupabaseClient()
        if (!client || (await client.rpc('set_worker_avatar', { image: null })).error) throw new Error()
      } else sessionStorage.removeItem(key)
      setUrl(''); window.dispatchEvent(new Event('her-avatar-updated')); setMessage(t('ပရိုဖိုင်ပုံ ဖယ်ရှားပြီးပါပြီ။', 'Profile picture removed.'))
    } catch { setMessage(t('ပရိုဖိုင်ပုံ ဖယ်ရှား၍မရပါ။', 'Could not remove the profile picture.')) }
    finally { setBusy(false) }
  }
  const initials = name.trim().split(/\s+/).slice(0,2).map(part => part[0]?.toUpperCase()).join('')
  return <div className="flex flex-col items-center gap-2">
    <div className="relative">
      <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-petal-cream text-2xl font-medium text-golden-ochre">
        {url ? <img src={url} alt={t('သင့်ပရိုဖိုင်ပုံ', 'Your profile picture')} className="h-full w-full object-cover" /> : <span aria-hidden="true">{initials || 'W'}</span>}
      </div>
      <button type="button" disabled={busy} onClick={() => input.current?.click()} aria-label={t('ပရိုဖိုင်ပုံ တင်ရန်', 'Upload profile picture')} className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-nude-hairline bg-creamy-ivory text-golden-ochre transition-colors duration-150 hover:bg-petal-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter"><Camera size={16} /></button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { const file = e.target.files?.[0]; if (file) void upload(file) }} />
    </div>
    {url && <button type="button" disabled={busy} onClick={() => void remove()} className="text-xs text-warm-umber underline">{t('ပုံဖယ်ရှားရန်', 'Remove picture')}</button>}
    {message && <p role="status" className="text-xs text-warm-umber">{message}</p>}
  </div>
}
