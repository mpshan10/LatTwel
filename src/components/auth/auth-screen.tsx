'use client'

import { authDestination } from '@/lib/auth-destination'
import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Scissors, LogIn } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { demoCredentials } from '@/lib/demo-credentials'
import { craftCategories } from '@/lib/data/craft-catalog'

type Screen = 'sign-in' | 'register' | 'reset-password'
type Role = 'worker' | 'vendor'
const field = 'mt-1.5 block h-12 w-full rounded-xl border border-transparent bg-[#eef0f3]/85 px-4 text-sm text-[#201b28] outline-none placeholder:text-[#777d88] focus:border-[#8b74c8] focus:bg-white focus:ring-2 focus:ring-[#8b74c8]/20'
const primary = 'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#24212b] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#3a304b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5b34b4] disabled:opacity-60'

export function AuthScreen({ screen, showLiveDemo = false }: { screen: Screen; showLiveDemo?: boolean }) {
  const router = useRouter()
  const params = useSearchParams()
  const { mode, switchDemoRole, refresh, currentUser, loading, error: profileError } = useHer()
  const [role, setRole] = useState<Role>(params.get('role') === 'vendor' ? 'vendor' : 'worker')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [step, setStep] = useState(1)
  const [interests, setInterests] = useState<string[]>([])
  const [experience, setExperience] = useState('')
  const [business, setBusiness] = useState('')
  const [offeredJobs, setOfferedJobs] = useState<string[]>([])
  const [location, setLocation] = useState('')
  const craft = interests[0] ?? 'crochet'
  const [orders, setOrders] = useState<boolean | null>(null)
  const [show, setShow] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const busy = submitting || pendingId !== null
  const [message, setMessage] = useState('')
  const [error, setError] = useState(() => {
    if (params.get('error') === 'profile') return 'Unable to load your account profile. Please try signing in again.'
    if (params.get('error') === 'confirmation') return 'The confirmation link is invalid or expired. Please sign in or request another link.'
    return ''
  })
  const [forgot, setForgot] = useState(false)
  const registering = screen === 'register'
  const resetting = screen === 'reset-password'
  const title = forgot ? 'Reset your password' : registering ? 'Create an account' : resetting ? 'Set a new password' : 'Welcome back'

  // Wait for the latest store refresh to render, including any overlapping focus reload.
  useEffect(() => {
    if (!pendingId || loading) return
    if (currentUser?.id !== pendingId) {
      setError(profileError || 'Unable to verify your account. Please sign in again.')
      setPendingId(null)
      return
    }
    router.replace(authDestination(currentUser.role, registering))
  }, [pendingId, loading, currentUser, profileError, registering, router])

  async function finishLogin(userId: string) {
    await refresh()
    setPendingId(userId)
  }

  async function demoLogin(type: Role) {
    setSubmitting(true); setError(''); setMessage('')
    try {
      const ok = await switchDemoRole(type)
      if (!ok) throw new Error('Could not open the demo account.')
      router.push(type === 'worker' ? '/profile' : '/vendor')
    } catch (err) { setError(err instanceof Error ? err.message : 'Demo sign-in failed.') }
    finally { setSubmitting(false) }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(''); setMessage('')
    if ((registering || resetting) && password !== confirm) { setError('Passwords do not match.'); return }
    if (registering && step === 1) {
      if (!firstName.trim() || !lastName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Enter your first name, last name and a valid email.'); return }
      if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) { setError('Use at least 8 characters with uppercase, lowercase and a number.'); return }
      setStep(2); return
    }
    if (registering && role === 'worker' && !interests.length) { setError('Select at least one craft.'); return }
    if (registering && role === 'worker' && !experience) { setError('Choose an experience level.'); return }
    if (registering && role === 'vendor' && (!business.trim() || !location.trim() || !offeredJobs.length)) { setError('Enter your business details and select at least one job category.'); return }
    if (mode === 'local-preview') {
      if (screen === 'sign-in' && !forgot) {
        const match = (Object.keys(demoCredentials) as Role[]).find(r => demoCredentials[r].email === email.trim().toLowerCase() && demoCredentials[r].password === password)
        if (match) { await demoLogin(match); return }
      }
      setError('Local Preview supports the demo accounts below. Connect Supabase for registration and password recovery.')
      return
    }
    const client = createBrowserSupabaseClient()
    if (!client) { setError('Authentication is not configured.'); return }
    setSubmitting(true)
    try {
      if (forgot) {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/auth/callback?next=/reset-password' })
        if (error) throw error
        setMessage('If this email has an account, a reset link will be sent.')
      } else if (resetting) {
        const { data, error } = await client.auth.updateUser({ password })
        if (error) throw error
        await finishLogin(data.user.id)
      } else if (registering) {
        const { data, error } = await client.auth.signUp({
          email: email.trim(), password,
          options: { emailRedirectTo: window.location.origin + '/auth/callback',
            data: { name: (firstName.trim() + ' ' + lastName.trim()).trim(), first_name: firstName.trim(), last_name: lastName.trim(), role, business_name: role === 'vendor' ? business.trim() : null, business_location: location.trim(), offered_jobs: offeredJobs,
              skill_goal: craft, craft_interests: interests, experienced: experience !== 'Beginner', experience_summary: experience + (orders === null ? '' : orders ? ' · Completed or sold orders' : ' · No previous orders') } },
        })
        if (error) throw error
        if (!data.session) { setMessage('Check your email to confirm your account before signing in.'); return }
        await finishLogin(data.session.user.id)
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        await finishLogin(data.user.id)
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.') }
    finally { setSubmitting(false) }
  }

  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[linear-gradient(180deg,#a9d9f4_0%,#dceffa_48%,#f9fbff_100%)] px-4 py-20 text-[#201b28]">
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-[-10%] bottom-[-14rem] h-[30rem] rounded-[50%] bg-white/75 blur-3xl" />
    <div aria-hidden="true" className="pointer-events-none absolute -bottom-64 left-[-15%] h-[42rem] w-[52rem] rounded-full border border-white/70" />
    <div aria-hidden="true" className="pointer-events-none absolute -bottom-72 right-[-18%] h-[48rem] w-[60rem] rounded-full border border-white/60" />
    <Link href="/" className="absolute left-5 top-5 z-10 inline-flex items-center gap-2 text-xl font-bold tracking-tight text-[#201b28] sm:left-10 sm:top-7">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5b34b4] text-white shadow-sm"><Scissors size={19} /></span>LatTwel<span className="-ml-2 text-[#5b34b4]">.</span>
    </Link>
    <section className="relative z-10 w-full max-w-[31rem] rounded-[2rem] border border-white/75 bg-white/80 px-6 py-8 shadow-[0_14px_45px_rgba(48,73,110,0.12)] backdrop-blur-xl sm:px-10 sm:py-10">
      <div className="mx-auto max-w-sm font-sans antialiased">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white bg-white/90 text-[#5b34b4] shadow-[0_8px_18px_rgba(57,78,113,0.12)]"><LogIn size={27} strokeWidth={1.7} /></div>
        <h1 className="text-center text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-2 text-center text-sm leading-relaxed text-[#686b75]">{forgot ? 'Enter your account email to receive a reset link.' : registering ? 'Create your LatTwel account in two short steps.' : resetting ? 'Choose a strong password for your account.' : 'Sign in to continue learning and working with LatTwel.'}</p>
          <form onSubmit={submit} className="mt-7 space-y-6">
            {registering && <p className="text-xs font-semibold uppercase tracking-wide text-[#5b34b4]">Step {step} of 2 · {step === 1 ? 'Account details' : role === 'worker' ? 'Skills and experience' : 'Business details'}</p>}
            {registering && step === 1 && <>
              <fieldset><legend className="text-sm font-semibold leading-6 text-[#292430]">Account type</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">{(['worker','vendor'] as Role[]).map(r => <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)} className={'rounded-lg border px-3 py-2.5 text-sm font-medium ' + (role === r ? 'border-[#5b34b4] bg-[#f2ecfc] text-[#4a2898]' : 'border-[#dedbe5] text-[#625b6e]')}>{r === 'worker' ? 'Worker' : 'Vendor'}</button>)}</div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-semibold leading-6 text-[#292430]">First name<input className={field} required maxLength={50} value={firstName} onChange={e => setFirstName(e.target.value)} autoComplete="given-name" /></label>
                <label className="block text-sm font-semibold leading-6 text-[#292430]">Last name<input className={field} required maxLength={50} value={lastName} onChange={e => setLastName(e.target.value)} autoComplete="family-name" /></label>
              </div>
            </>}
            {registering && step === 2 && (role === 'vendor' ? <><label className="block text-sm font-semibold leading-6 text-[#292430]">Business name<input className={field} required maxLength={120} value={business} onChange={e => setBusiness(e.target.value)} autoComplete="organization" /></label>
              <label className="block text-sm font-semibold leading-6 text-[#292430]">City or township<input className={field} required maxLength={120} value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Yangon" autoComplete="address-level2" /></label>
              <fieldset><legend className="text-sm font-semibold leading-6 text-[#292430]">What kinds of jobs can you offer?</legend>
                <div className="mt-3 flex flex-wrap gap-2">{craftCategories.map(c => <button key={c.key} type="button" aria-pressed={offeredJobs.includes(c.key)} onClick={() => setOfferedJobs(old => old.includes(c.key) ? old.filter(k => k !== c.key) : [...old,c.key])} className={'rounded-full border px-3 py-2 text-sm ' + (offeredJobs.includes(c.key) ? 'border-[#5b34b4] bg-[#f2ecfc] text-[#4a2898]' : 'border-[#dedbe5] text-[#625b6e]')}>{c.label}</button>)}</div>
              </fieldset>
              </> : <>
              <fieldset><legend className="text-sm font-semibold leading-6 text-[#292430]">Which crafts do you know or want to learn?</legend>
                <div className="mt-2 flex flex-wrap gap-2">{craftCategories.map(c => <button key={c.key} type="button" aria-pressed={interests.includes(c.key)} onClick={() => setInterests(old => old.includes(c.key) ? old.filter(k => k !== c.key) : [...old,c.key])} className={'rounded-full border px-3 py-2 text-sm ' + (interests.includes(c.key) ? 'border-[#5b34b4] bg-[#f2ecfc] text-[#4a2898]' : 'border-[#dedbe5] text-[#625b6e]')}>{c.label}</button>)}</div>
              </fieldset>
              <fieldset><legend className="text-sm font-semibold leading-6 text-[#292430]">What is your experience level?</legend>
                <div className="mt-3 grid gap-2.5">{[
                  ['Beginner','Just starting'],
                  ['Some practice','Made a few items'],
                  ['Intermediate','Can work independently'],
                  ['Experienced','Have completed orders'],
                ].map(([level, description]) => <button type="button" key={level} aria-pressed={experience === level} onClick={() => setExperience(level)} className={'flex flex-col items-start gap-0.5 rounded-xl border px-4 py-3 text-left text-sm leading-5 transition-colors ' + (experience === level ? 'border-[#5b34b4] bg-[#f2ecfc] text-[#4a2898]' : 'border-[#dedbe5] bg-white/70 text-[#625b6e]')}><span className="font-semibold">{level}</span><span className="text-xs font-normal text-[#625b6e]">{description}</span></button>)}</div>
              </fieldset>
              <fieldset><legend className="text-sm font-semibold leading-6 text-[#292430]">Have you sold or completed craft orders before?</legend>
                <div className="mt-3 flex gap-3">{[true,false].map(value => <button key={String(value)} type="button" aria-pressed={orders === value} onClick={() => setOrders(orders === value ? null : value)} className={'min-h-11 flex-1 rounded-xl border px-5 py-2 text-sm font-medium ' + (orders === value ? 'border-[#5b34b4] bg-[#f2ecfc] text-[#4a2898]' : 'border-[#dedbe5]')}>{value ? 'Yes' : 'No'}</button>)}</div>
              </fieldset>
            </>)}
            {!resetting && (!registering || step === 1) && <label className="block text-sm font-semibold leading-6 text-[#292430]">Email<input className={field} type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>}
            {!forgot && (!registering || step === 1) && <>
              <label className="block text-sm font-semibold leading-6 text-[#292430]">Password
                <span className="relative block"><input className={field + ' pr-11'} type={show ? 'text' : 'password'} minLength={8} required autoComplete={registering || resetting ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" />
                  <button type="button" className="absolute right-3 top-3 text-[#625b6e]" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </span>
              </label>
              {(registering || resetting) && <label className="block text-sm font-semibold leading-6 text-[#292430]">Confirm password<input className={field} type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></label>}
            </>}
            {screen === 'sign-in' && !forgot && <button type="button" className="block text-sm font-medium text-[#5b34b4] hover:underline" onClick={() => { setForgot(true); setError(''); setMessage('') }}>Forgot password?</button>}
            {registering && step === 1 && <p className="text-xs text-[#625b6e]">At least 8 characters, including uppercase, lowercase and a number.</p>}
            {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
            {message && <p role="status" className="text-sm text-emerald-800">{message}</p>}
            <button type="submit" className={primary} disabled={busy}>{busy ? 'Please wait…' : forgot ? 'Send reset link' : registering ? step === 1 ? 'Continue' : 'Create account' : resetting ? 'Update password' : 'Sign in'} <ArrowRight size={16} /></button>
          </form>
          <p className="mt-7 text-center text-sm leading-6 text-[#625b6e]">
            {forgot ? <button className="font-medium text-[#5b34b4]" onClick={() => { setForgot(false); setMessage(''); setError('') }}>Back to sign in</button>
              : registering ? <>Already have an account? <Link href="/sign-in" className="font-medium text-[#5b34b4]">Sign in</Link></>
              : !resetting && <>New to LatTwel? <Link href="/register" className="font-medium text-[#5b34b4]">Create account</Link></>}
          </p>
          {(mode === 'local-preview' || showLiveDemo) && screen === 'sign-in' && !forgot && <div className="mt-6 border-t border-[#e7e2ee] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#625b6e]">Demo accounts</p>
            <div className="mt-2 grid grid-cols-2 gap-2">{(['worker','vendor'] as Role[]).map(r => <button key={r} type="button" disabled={busy} onClick={() => void demoLogin(r)} className="rounded-lg border border-[#dedbe5] px-3 py-2 text-sm font-medium text-[#4a2898] hover:bg-[#f2ecfc]">{r === 'worker' ? 'Worker demo' : 'Vendor demo'}</button>)}</div>
            <div className="mt-3 space-y-1 rounded-xl border border-[#e2d9f2] bg-[#f6f2fc] p-3 text-xs leading-5 text-[#493b60]">
              <p className="font-semibold text-[#4a2898]">Default demo credentials</p>
              <p>Worker email: <span className="select-all font-medium">{demoCredentials.worker.email}</span></p>
              <p>Vendor email: <span className="select-all font-medium">{demoCredentials.vendor.email}</span></p>
              <p>Password: <span className="select-all font-medium">{demoCredentials.worker.password}</span></p>
            </div>
          </div>}
        </div>
    </section>
  </main>
}


