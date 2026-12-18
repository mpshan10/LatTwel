'use client'

import { authDestination } from '@/lib/auth-destination'
import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, Scissors, LogIn } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { demoCredentials } from '@/lib/demo-credentials'
import { useLanguage } from '@/lib/i18n/language-context'
import { LanguageToggle } from '@/components/layout/LanguageToggle'
import { craftCategories, craftLabel } from '@/lib/data/craft-catalog'

type Screen = 'sign-in' | 'register' | 'reset-password'
type Role = 'worker' | 'vendor'
const field = 'mt-1.5 block h-12 w-full rounded-xl border border-nude-hairline bg-linen-canvas px-4 text-[15px] text-espresso-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-warm-umber focus:border-honey-butter focus:outline-none focus:ring-2 focus:ring-honey-butter'
const primary = 'inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-honey-butter px-8 text-sm font-semibold text-espresso-on-honey shadow-ambient transition-[background-color,box-shadow] duration-150 hover:bg-honey-butter-hover hover:shadow-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter disabled:opacity-60'

export function AuthScreen({ screen, showLiveDemo = false }: { screen: Screen; showLiveDemo?: boolean }) {
  const router = useRouter()
  const params = useSearchParams()
  const { language, t } = useLanguage()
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
  const [error, setError] = useState(params.get('error') === 'profile' ? 'profile_error' : params.get('error') === 'confirmation' ? 'confirmation_error' : '')
  const [forgot, setForgot] = useState(false)
  const registering = screen === 'register'
  const resetting = screen === 'reset-password'
  const title = forgot
    ? t('စကားဝှက် ပြန်လည်သတ်မှတ်ရန်', 'Reset your password')
    : registering
      ? t('အကောင့်အသစ် ဖွင့်ရန်', 'Create an account')
      : resetting
        ? t('စကားဝှက်အသစ် သတ်မှတ်ရန်', 'Set a new password')
        : t('ပြန်လည်ကြိုဆိုပါသည်', 'Welcome back')

  const displayError =
    error === 'confirmation_error'
      ? t(
          'အတည်ပြုလင့်ခ် မမှန်ကန်ပါ သို့မဟုတ် သက်တမ်းကုန်ဆုံးသွားပါပြီ။ ပြန်လည်ဝင်ရောက်ပါ သို့မဟုတ် လင့်ခ်အသစ်တောင်းပါ။',
          'The confirmation link is invalid or expired. Please sign in or request another link.'
        )
      : error === 'profile_error'
        ? t('အကောင့်ပရိုဖိုင်ကို ဖွင့်၍မရပါ။ ထပ်မံဝင်ရောက်ကြည့်ပါ။', 'Unable to load your account profile. Please try signing in again.')
        : error

  // Wait for the latest store refresh to render, including any overlapping focus reload.
  useEffect(() => {
    if (!pendingId || loading) return
    if (currentUser?.id !== pendingId) {
      setError(profileError || 'profile_error')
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
      if (!ok) throw new Error(t('အစမ်းအကောင့် ဖွင့်၍မရပါ။', 'Could not open the demo account.'))
      router.push(type === 'worker' ? '/profile' : '/vendor')
    } catch (err) { setError(err instanceof Error ? err.message : t('အစမ်းဝင်ရောက်မှု မအောင်မြင်ပါ။', 'Demo sign-in failed.')) }
    finally { setSubmitting(false) }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(''); setMessage('')
    if ((registering || resetting) && password !== confirm) { setError(t('စကားဝှက်နှစ်ခု မတူညီပါ။', 'Passwords do not match.')); return }
    if (registering && step === 1) {
      if (!firstName.trim() || !lastName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError(t('အမည်၊ မျိုးရိုးအမည်နှင့် မှန်ကန်သော အီးမေးလ်ထည့်ပါ။', 'Enter your first name, last name and a valid email.')); return }
      if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) { setError(t('စာလုံးအကြီး၊ အသေးနှင့် ဂဏန်းပါဝင်သော အနည်းဆုံး စာလုံး ၈ လုံး ထည့်ပါ။', 'Use at least 8 characters with uppercase, lowercase and a number.')); return }
      setStep(2); return
    }
    if (registering && role === 'worker' && !interests.length) { setError(t('အနည်းဆုံး လက်မှုပညာတစ်ခု ရွေးချယ်ပါ။', 'Select at least one craft.')); return }
    if (registering && role === 'worker' && !experience) { setError(t('အတွေ့အကြုံအဆင့် ရွေးချယ်ပါ။', 'Choose an experience level.')); return }
    if (registering && role === 'vendor' && (!business.trim() || !location.trim() || !offeredJobs.length)) { setError(t('လုပ်ငန်းအချက်အလက်များ ဖြည့်ပြီး အနည်းဆုံး အလုပ်အမျိုးအစားတစ်ခု ရွေးပါ။', 'Enter your business details and select at least one job category.')); return }
    if (mode === 'local-preview') {
      if (screen === 'sign-in' && !forgot) {
        const match = (Object.keys(demoCredentials) as Role[]).find(r => demoCredentials[r].email === email.trim().toLowerCase() && demoCredentials[r].password === password)
        if (match) { await demoLogin(match); return }
      }
      setError(t('အစမ်းကြည့်ရှုမှုတွင် အောက်ပါ အစမ်းအကောင့်များကိုသာ အသုံးပြုနိုင်ပါသည်။ အကောင့်သစ်ဖွင့်ရန် Supabase ချိတ်ဆက်ပါ။', 'Local Preview supports the demo accounts below. Connect Supabase for registration and password recovery.'))
      return
    }
    const client = createBrowserSupabaseClient()
    if (!client) { setError(t('အကောင့်စနစ် ချိတ်ဆက်မထားပါ။', 'Authentication is not configured.')); return }
    setSubmitting(true)
    try {
      if (forgot) {
        const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/auth/callback?next=/reset-password' })
        if (error) throw error
        setMessage(t('ဤအီးမေးလ်ဖြင့် အကောင့်ရှိပါက ပြန်လည်သတ်မှတ်ရန် လင့်ခ်ပေးပို့ပါမည်။', 'If this email has an account, a reset link will be sent.'))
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
        if (!data.session) { setMessage(t('ဝင်ရောက်ခြင်းမပြုမီ သင့်အီးမေးလ်ရှိ အတည်ပြုလင့်ခ်ကို စစ်ဆေးပါ။', 'Check your email to confirm your account before signing in.')); return }
        await finishLogin(data.session.user.id)
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        await finishLogin(data.user.id)
      }
    } catch (err) { setError(err instanceof Error ? err.message : t('အကောင့်ဝင်ရောက်မှု မအောင်မြင်ပါ။ ထပ်မံကြိုးစားပါ။', 'Authentication failed. Please try again.')) }
    finally { setSubmitting(false) }
  }

  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-linen-canvas px-4 py-20 text-espresso-ink">
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-[-10%] bottom-[-16rem] h-[32rem] rounded-full bg-sandstone-band/70 blur-3xl" />
    <div aria-hidden="true" className="pointer-events-none absolute -bottom-64 left-[-15%] h-[42rem] w-[52rem] rounded-full border border-nude-hairline/70" />
    <div aria-hidden="true" className="pointer-events-none absolute -bottom-72 right-[-18%] h-[48rem] w-[60rem] rounded-full border border-nude-hairline/60" />
    <Link href="/" className="absolute left-5 top-5 z-10 inline-flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-espresso-ink sm:left-10 sm:top-7">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-honey-butter text-espresso-on-honey shadow-ambient"><Scissors size={19} /></span>LatTwel<span className="-ml-2 text-golden-ochre">.</span>
    </Link>
    <div className="absolute right-5 top-5 z-10 sm:right-10 sm:top-7">
      <LanguageToggle />
    </div>
    <section className="relative z-10 w-full max-w-[31rem] rounded-2xl border border-nude-hairline bg-creamy-ivory px-6 py-8 shadow-modal sm:px-10 sm:py-10">
      <div className="mx-auto max-w-sm font-sans antialiased">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-petal-cream text-golden-ochre shadow-ambient"><LogIn size={27} strokeWidth={1.7} /></div>
        <h1 className="font-display text-center text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-2 text-center text-sm leading-relaxed text-warm-umber">{forgot ? t('စကားဝှက်ပြန်လည်သတ်မှတ်ရန် လင့်ခ်လက်ခံမည့် အီးမေးလ်ကို ထည့်ပါ။', 'Enter your account email to receive a reset link.') : registering ? t('အဆင့် (၂) ဆင့်ဖြင့် LatTwel အကောင့်အသစ် ဖွင့်ပါ။', 'Create your LatTwel account in two short steps.') : resetting ? t('သင့်အကောင့်အတွက် ခိုင်မာသော စကားဝှက်အသစ် ရွေးချယ်ပါ။', 'Choose a strong password for your account.') : t('LatTwel ဖြင့် ဆက်လက်သင်ယူပြီး အလုပ်လုပ်ကိုင်ရန် ဝင်ရောက်ပါ။', 'Sign in to continue learning and working with LatTwel.')}</p>
          <form onSubmit={submit} className="mt-7 space-y-6">
            {registering && <p className="text-xs font-semibold uppercase tracking-[0.25px] text-golden-ochre">{t(`အဆင့် ${step} / ၂`, `Step ${step} of 2`)} · {step === 1 ? t('အကောင့်အချက်အလက်', 'Account details') : role === 'worker' ? t('ကျွမ်းကျင်မှုနှင့် အတွေ့အကြုံ', 'Skills and experience') : t('လုပ်ငန်းအချက်အလက်', 'Business details')}</p>}
            {registering && step === 1 && <>
              <fieldset><legend className="block text-xs font-medium leading-normal tracking-[0.25px] text-warm-umber">{t('အကောင့်အမျိုးအစား', 'Account type')}</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">{(['worker','vendor'] as Role[]).map(r => <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)} className={'rounded-full border px-4 py-2.5 text-xs font-semibold transition-colors duration-150 cursor-pointer ' + (role === r ? 'border-honey-butter bg-honey-butter text-espresso-on-honey' : 'border-nude-hairline bg-creamy-ivory text-warm-umber hover:text-golden-ochre')}>{r === 'worker' ? t('လုပ်သား', 'Worker') : t('လုပ်ငန်းရှင်', 'Vendor')}</button>)}</div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-semibold leading-6 text-espresso-ink">{t('အမည်', 'First name')}<input className={field} required maxLength={50} value={firstName} onChange={e => setFirstName(e.target.value)} autoComplete="given-name" /></label>
                <label className="block text-sm font-semibold leading-6 text-espresso-ink">{t('မျိုးရိုးအမည်', 'Last name')}<input className={field} required maxLength={50} value={lastName} onChange={e => setLastName(e.target.value)} autoComplete="family-name" /></label>
              </div>
            </>}
            {registering && step === 2 && (role === 'vendor' ? <><label className="block text-sm font-semibold leading-6 text-espresso-ink">{t('လုပ်ငန်းအမည်', 'Business name')}<input className={field} required maxLength={120} value={business} onChange={e => setBusiness(e.target.value)} autoComplete="organization" /></label>
              <label className="block text-sm font-semibold leading-6 text-espresso-ink">{t('မြို့ သို့မဟုတ် မြို့နယ်', 'City or township')}<input className={field} required maxLength={120} value={location} onChange={e => setLocation(e.target.value)} placeholder={t('ဥပမာ - ရန်ကုန်', 'e.g. Yangon')} autoComplete="address-level2" /></label>
              <fieldset><legend className="block text-xs font-medium leading-normal tracking-[0.25px] text-warm-umber">{t('မည်သည့်လက်မှုအလုပ်များ ပေးအပ်နိုင်ပါသလဲ?', 'What kinds of jobs can you offer?')}</legend>
                <div className="mt-3 flex flex-wrap gap-2">{craftCategories.map(c => <button key={c.key} type="button" aria-pressed={offeredJobs.includes(c.key)} onClick={() => setOfferedJobs(old => old.includes(c.key) ? old.filter(k => k !== c.key) : [...old,c.key])} className={'rounded-full border px-4 py-2 text-xs font-semibold transition-colors duration-150 cursor-pointer ' + (offeredJobs.includes(c.key) ? 'border-honey-butter bg-honey-butter text-espresso-on-honey' : 'border-nude-hairline bg-creamy-ivory text-warm-umber hover:text-golden-ochre')}>{craftLabel(c.key, language)}</button>)}</div>
              </fieldset>
              </> : <>
              <fieldset><legend className="block text-xs font-medium leading-normal tracking-[0.25px] text-warm-umber">{t('မည်သည့်လက်မှုပညာများ တတ်မြောက်ပြီး သို့မဟုတ် လေ့လာလိုပါသလဲ?', 'Which crafts do you know or want to learn?')}</legend>
                <div className="mt-2 flex flex-wrap gap-2">{craftCategories.map(c => <button key={c.key} type="button" aria-pressed={interests.includes(c.key)} onClick={() => setInterests(old => old.includes(c.key) ? old.filter(k => k !== c.key) : [...old,c.key])} className={'rounded-full border px-4 py-2 text-xs font-semibold transition-colors duration-150 cursor-pointer ' + (interests.includes(c.key) ? 'border-honey-butter bg-honey-butter text-espresso-on-honey' : 'border-nude-hairline bg-creamy-ivory text-warm-umber hover:text-golden-ochre')}>{craftLabel(c.key, language)}</button>)}</div>
              </fieldset>
              <fieldset><legend className="block text-xs font-medium leading-normal tracking-[0.25px] text-warm-umber">{t('သင့်အတွေ့အကြုံအဆင့်က ဘယ်လိုရှိပါသလဲ?', 'What is your experience level?')}</legend>
                <div className="mt-3 grid gap-2.5">{[
                  ['Beginner', t('အခြေခံ', 'Beginner'), t('ယခုမှ စတင်လေ့လာနေသူ', 'Just starting')],
                  ['Some practice', t('အနည်းငယ် လေ့ကျင့်ဖူးသူ', 'Some practice'), t('ပစ္စည်းအနည်းငယ် ပြုလုပ်ဖူးသူ', 'Made a few items')],
                  ['Intermediate', t('အလယ်အလတ်', 'Intermediate'), t('ကိုယ်တိုင်လုပ်ဆောင်နိုင်သူ', 'Can work independently')],
                  ['Experienced', t('အတွေ့အကြုံရှိသူ', 'Experienced'), t('အော်ဒါများ လုပ်ကိုင်ဖူးသူ', 'Have completed orders')],
                ].map(([level, label, description]) => <button type="button" key={level} aria-pressed={experience === level} onClick={() => setExperience(level)} className={'flex flex-col items-start gap-0.5 rounded-xl border px-4 py-3 text-left text-sm leading-snug transition-colors duration-150 cursor-pointer ' + (experience === level ? 'border-honey-butter bg-petal-cream text-espresso-on-honey' : 'border-nude-hairline bg-linen-canvas text-warm-umber hover:bg-oatmeal-fill')}><span className="font-semibold">{label}</span><span className="text-xs font-normal text-warm-umber">{description}</span></button>)}</div>
              </fieldset>
              <fieldset><legend className="block text-xs font-medium leading-normal tracking-[0.25px] text-warm-umber">{t('ယခင်က လက်မှုအော်ဒါများ ရောင်းချဖူးပါသလား?', 'Have you sold or completed craft orders before?')}</legend>
                <div className="mt-3 flex gap-3">{[true,false].map(value => <button key={String(value)} type="button" aria-pressed={orders === value} onClick={() => setOrders(orders === value ? null : value)} className={'min-h-11 flex-1 rounded-full border px-5 py-2 text-sm font-medium transition-colors duration-150 cursor-pointer ' + (orders === value ? 'border-honey-butter bg-honey-butter text-espresso-on-honey' : 'border-nude-hairline bg-creamy-ivory text-espresso-ink hover:bg-oatmeal-fill')}>{value ? t('ရှိပါသည်', 'Yes') : t('မရှိပါ', 'No')}</button>)}</div>
              </fieldset>
            </>)}
            {!resetting && (!registering || step === 1) && <label className="block text-sm font-semibold leading-6 text-espresso-ink">{t('အီးမေးလ်', 'Email')}<input className={field} type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" /></label>}
            {!forgot && (!registering || step === 1) && <>
              <label className="block text-sm font-semibold leading-6 text-espresso-ink">{t('စကားဝှက်', 'Password')}
                <span className="relative block"><input className={field + ' pr-11'} type={show ? 'text' : 'password'} minLength={8} required autoComplete={registering || resetting ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} placeholder={t('စကားဝှက် ထည့်သွင်းပါ', 'Enter your password')} />
                  <button type="button" className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full text-warm-umber transition-colors duration-150 hover:bg-oatmeal-fill hover:text-golden-ochre cursor-pointer" aria-label={show ? t('စကားဝှက် ဝှက်ရန်', 'Hide password') : t('စကားဝှက် ကြည့်ရန်', 'Show password')} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </span>
              </label>
              {(registering || resetting) && <label className="block text-sm font-semibold leading-6 text-espresso-ink">{t('စကားဝှက် အတည်ပြုရန်', 'Confirm password')}<input className={field} type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></label>}
            </>}
            {screen === 'sign-in' && !forgot && <button type="button" className="block text-sm font-medium text-golden-ochre hover:underline" onClick={() => { setForgot(true); setError(''); setMessage('') }}>{t('စကားဝှက် မေ့နေပါသလား?', 'Forgot password?')}</button>}
            {registering && step === 1 && <p className="text-xs text-warm-umber">{t('စာလုံးအကြီး၊ အသေးနှင့် ဂဏန်းပါဝင်သော အနည်းဆုံး စာလုံး ၈ လုံး ထည့်ပါ။', 'At least 8 characters, including uppercase, lowercase and a number.')}</p>}
            {displayError && <p role="alert" className="rounded-xl border border-brick-error/30 bg-petal-cream px-4 py-3 text-sm text-brick-error">{displayError}</p>}
            {message && <p role="status" className="rounded-xl border border-honey-butter bg-petal-cream px-4 py-3 text-sm text-golden-ochre">{message}</p>}
            <button type="submit" className={primary} disabled={busy}>{busy ? t('ခေတ္တစောင့်ပါ…', 'Please wait…') : forgot ? t('ပြန်လည်သတ်မှတ်ရန် လင့်ခ်ပို့မည်', 'Send reset link') : registering ? step === 1 ? t('ဆက်လက်ရန်', 'Continue') : t('အကောင့်ဖွင့်မည်', 'Create account') : resetting ? t('စကားဝှက် ပြောင်းမည်', 'Update password') : t('ဝင်ရောက်မည်', 'Sign in')} <ArrowRight size={16} /></button>
          </form>
          <p className="mt-7 text-center text-sm leading-6 text-warm-umber">
            {forgot ? <button className="font-medium text-golden-ochre" onClick={() => { setForgot(false); setMessage(''); setError('') }}>{t('ဝင်ရောက်ရန် စာမျက်နှာသို့ ပြန်သွားရန်', 'Back to sign in')}</button>
              : registering ? <>{t('အကောင့်ရှိပြီးသားလား?', 'Already have an account?')} <Link href="/sign-in" className="font-medium text-golden-ochre">{t('ဝင်ရောက်ရန်', 'Sign in')}</Link></>
              : !resetting && <>{t('LatTwel တွင် အသစ်လား?', 'New to LatTwel?')} <Link href="/register" className="font-medium text-golden-ochre">{t('အကောင့်အသစ် ဖွင့်ရန်', 'Create account')}</Link></>}
          </p>
          {(mode === 'local-preview' || showLiveDemo) && screen === 'sign-in' && !forgot && <div className="mt-6 border-t border-nude-hairline pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.25px] text-warm-umber">{t('အစမ်းအကောင့်များ', 'Demo accounts')}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">{(['worker','vendor'] as Role[]).map(r => <button key={r} type="button" disabled={busy} onClick={() => void demoLogin(r)} className="rounded-full border border-nude-hairline bg-creamy-ivory px-4 py-2 text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:bg-oatmeal-fill cursor-pointer">{r === 'worker' ? t('လုပ်သား အစမ်းအကောင့်', 'Worker demo') : t('လုပ်ငန်းရှင် အစမ်းအကောင့်', 'Vendor demo')}</button>)}</div>
            <div className="mt-3 space-y-1 rounded-xl border border-nude-hairline bg-linen-canvas p-3 text-xs leading-5 text-deep-cocoa">
              <p className="font-semibold text-golden-ochre">{t('မူလ အစမ်းအကောင့် အချက်အလက်', 'Default demo credentials')}</p>
              <p>{t('လုပ်သား အီးမေးလ်:', 'Worker email:')} <span className="select-all font-medium">{demoCredentials.worker.email}</span></p>
              <p>{t('လုပ်ငန်းရှင် အီးမေးလ်:', 'Vendor email:')} <span className="select-all font-medium">{demoCredentials.vendor.email}</span></p>
              <p>{t('စကားဝှက်:', 'Password:')} <span className="select-all font-medium">{demoCredentials.worker.password}</span></p>
            </div>
          </div>}
        </div>
    </section>
  </main>
}
