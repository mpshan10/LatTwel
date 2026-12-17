'use client'

import type { Route } from 'next'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import {
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Compass,
  HeartHandshake,
  LogOut,
  Scissors,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  SlidersHorizontal,
  Sparkles,
  ArrowLeftRight,
  Users,
  UserRound,
} from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase/client'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { LanguageToggle } from '@/components/layout/LanguageToggle'
import { AssistantProvider } from '@/components/assistant/assistant-store'
import { AssistantLauncher } from '@/components/assistant/AssistantLauncher'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface NavItem {
  href: Route
  labelMy: string
  labelEn: string
  icon: typeof Compass
}

const WORKER_NAV: NavItem[] = [
  { href: '/assistant', labelMy: 'LatTwel လက်ထောက်', labelEn: 'LatTwel Intelligence', icon: Sparkles },
  { href: '/onboarding', labelMy: 'စတင်သတ်မှတ်ရန်', labelEn: 'Onboarding', icon: SlidersHorizontal },
  { href: '/learn', labelMy: 'သင်ယူမှုနှင့် အစီအစဉ်', labelEn: 'Learn & Plan', icon: BookOpen },
  { href: '/opportunities', labelMy: 'အလုပ်အခွင့်အလမ်းများ', labelEn: 'Opportunities', icon: Briefcase },
  { href: '/assignments', labelMy: 'ကျွန်မ၏ အလုပ်များ', labelEn: 'My Work', icon: CheckCircle2 },
  { href: '/transactions', labelMy: 'အလုပ်နှင့် ငွေစာရင်း', labelEn: 'Work & Payouts', icon: ArrowLeftRight },
  { href: '/circle', labelMy: 'LatTwel အသိုင်းအဝိုင်း', labelEn: 'LatTwel Circle', icon: HeartHandshake },
  { href: '/impact', labelMy: 'အကျိုးသက်ရောက်မှု', labelEn: 'Impact', icon: BarChart3 },
]

const VENDOR_NAV: NavItem[] = [
  { href: '/vendor', labelMy: 'အလုပ်အခွင့်အလမ်းများ', labelEn: 'Opportunities', icon: Briefcase },
  { href: '/vendor/applicants', labelMy: 'လျှောက်ထားသူများ', labelEn: 'Applicants', icon: Users },
  { href: '/vendor/transactions', labelMy: 'အလုပ်နှင့် ငွေစာရင်း', labelEn: 'Work & Payouts', icon: ArrowLeftRight },
  { href: '/impact', labelMy: 'အကျိုးသက်ရောက်မှု အစီရင်ခံစာ', labelEn: 'Impact Report', icon: BarChart3 },
]

const PUBLIC_NAV: NavItem[] = [
  { href: '/', labelMy: 'ခြုံငုံကြည့်ရန်', labelEn: 'Overview', icon: Compass },
  { href: '/impact', labelMy: 'အကျိုးသက်ရောက်မှု', labelEn: 'Impact', icon: BarChart3 },
]

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { language, t } = useLanguage()
  const {
    mode,
    currentUser,
    profiles,
    selectPreviewProfile,
    busy,
    error,
    clearError,
    switchDemoRole,
    signOut,
    resetPreviewData,
  } = useHer()

  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.sessionStorage.getItem('lattwel_sidebar_collapsed') === '1'
  })
  const [mobileOpen, setMobileOpen] = useState(false)

  const toggleSidebarCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem('lattwel_sidebar_collapsed', next ? '1' : '0')
      }
      return next
    })
  }

  if (['/sign-in', '/register', '/reset-password'].includes(pathname)) return <>{children}</>

  const navItems = currentUser?.role === 'worker' ? WORKER_NAV
    : currentUser?.role === 'vendor' ? VENDOR_NAV : PUBLIC_NAV

  const handleQuickSwitch = async (role: 'worker' | 'vendor') => {
    if (await switchDemoRole(role)) {
      setMobileOpen(false)
      router.push(role === 'worker' ? '/learn' : '/vendor')
    }
  }

  return (
    <AssistantProvider>
      <div className="flex min-h-screen bg-[#faf9fb] text-[#141218]">
        {mobileOpen && <button aria-label="Close navigation" onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/35 lg:hidden" />}
        <aside className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#e7e2ee] bg-white transition-[width,transform] duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:shrink-0',
          mobileOpen ? 'w-64 translate-x-0' : '-translate-x-full lg:translate-x-0',
          collapsed ? 'lg:w-[76px]' : 'lg:w-64'
        )}>
          <div className={cn('flex h-20 shrink-0 items-center gap-3 border-b border-[#e7e2ee] px-4', collapsed && 'lg:justify-center')}>
            <Link href="/" onClick={() => setMobileOpen(false)} aria-label="LatTwel home"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#5b34b4] text-white">
              <Scissors size={22} strokeWidth={2} />
            </Link>
            <div className={cn('min-w-0 leading-tight', collapsed && 'lg:hidden')}>
              <Link href="/" className="text-xl font-bold tracking-tight">LatTwel<span className="text-[#5b34b4]">.</span></Link>
              <p className="text-xs text-[#625b6e]">{t('လုပ်ငန်းခွင်', 'Workspace')}</p>
            </div>
            <button className="ml-auto p-2 lg:hidden" aria-label={t('လမ်းညွှန်မီနူး ပိတ်ရန်', 'Close navigation')} onClick={() => setMobileOpen(false)}><X size={20} /></button>
          </div>
          <nav aria-label={t('အဓိက လမ်းညွှန်', 'Primary navigation')} className="flex-1 space-y-1 overflow-y-auto px-3 py-6">
            {navItems.map(item => {
              const Icon = item.icon
              const itemLabel = language === 'my' ? item.labelMy : item.labelEn
              const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href + '/'))
              return <Link key={item.href} href={item.href} title={collapsed ? itemLabel : undefined}
                aria-label={itemLabel} aria-current={active ? 'page' : undefined} onClick={() => setMobileOpen(false)}
                className={cn('relative flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
                  collapsed && 'lg:justify-center lg:px-0',
                  active ? 'bg-[#f2ecfc] text-[#4a2898]' : 'text-[#625b6e] hover:bg-[#f6f3fa] hover:text-[#4a2898]')}>
                <Icon className="h-5 w-5 shrink-0" strokeWidth={1.8} />
                <span className={cn(collapsed && 'lg:hidden')}>{itemLabel}</span>
                {active && <span className="absolute inset-y-3 left-0 w-0.5 rounded-full bg-[#5b34b4]" />}
              </Link>
            })}
          </nav>
          <div className="border-t border-[#e7e2ee] p-3">
            <button type="button" onClick={toggleSidebarCollapsed} aria-expanded={!collapsed}
              title={collapsed ? t('ဘေးဘား ချဲ့ရန်', 'Expand sidebar') : t('ဘေးဘား ကျုံ့ရန်', 'Collapse sidebar')}
              aria-label={collapsed ? t('ဘေးဘား ချဲ့ရန်', 'Expand sidebar') : t('ဘေးဘား ကျုံ့ရန်', 'Collapse sidebar')}
              className={cn(
                'hidden min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-[#625b6e] hover:bg-[#f6f3fa] hover:text-[#4a2898] lg:flex cursor-pointer',
                collapsed && 'lg:justify-center lg:px-0'
              )}>
              {collapsed ? <PanelLeftOpen size={20} className="shrink-0" /> : <PanelLeftClose size={20} className="shrink-0" />}
              {!collapsed && <span>{t('ဘေးဘား ကျုံ့ရန်', 'Collapse sidebar')}</span>}
            </button>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[#e7e2ee] bg-white px-4 py-3 md:px-8">
            <div className="flex items-center gap-3">
              <button aria-label={t('လမ်းညွှန်မီနူး ဖွင့်ရန်', 'Open navigation')} aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-[#e7e2ee] p-2 lg:hidden"><Menu size={20} /></button>
              <button
                type="button"
                onClick={toggleSidebarCollapsed}
                aria-expanded={!collapsed}
                title={collapsed ? t('ဘေးဘား ချဲ့ရန်', 'Expand sidebar') : t('ဘေးဘား ကျုံ့ရန်', 'Collapse sidebar')}
                aria-label={collapsed ? t('ဘေးဘား ချဲ့ရန်', 'Expand sidebar') : t('ဘေးဘား ကျုံ့ရန်', 'Collapse sidebar')}
                className="hidden lg:inline-flex items-center justify-center rounded-xl border border-[#e7e2ee] p-2 text-[#625b6e] hover:bg-[#f6f3fa] hover:text-[#4a2898] cursor-pointer"
              >
                {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
              </button>
              <span className="inline-flex items-center gap-2 rounded-xl border border-[#e7e2ee] px-3 py-1.5 text-sm font-semibold text-[#4a2898]">
                <Briefcase size={16} /> LatTwel
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <LanguageToggle />
              <Badge variant={mode === 'supabase-live' ? 'success' : 'neutral'}>
                <span className={cn('h-1.5 w-1.5 rounded-full', mode === 'supabase-live' ? 'bg-emerald-500' : 'bg-amber-500')} />
                {mode === 'supabase-live' ? t('တိုက်ရိုက်ဒေတာဘေ့စ်', 'Live Database') : t('အစမ်းကြည့်ရှုမှု', 'Local Preview')}
              </Badge>
              {mode === 'local-preview' && <div className="flex items-center rounded-xl border border-[#e7e2ee] bg-[#faf9fb] p-1">
                {(['worker', 'vendor'] as const).map(role => <button key={role} type="button" disabled={busy}
                  onClick={() => handleQuickSwitch(role)}
                  className={cn('rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer', currentUser?.role === role ? 'bg-[#5b34b4] text-white' : 'text-[#625b6e]')}>
                  {role === 'worker' ? t('လုပ်သား', 'Worker') : t('လုပ်ငန်းရှင်', 'Vendor')}
                </button>)}
              </div>}
              {mode === 'local-preview' && currentUser && <select aria-label={t('အစမ်းပရိုဖိုင်', 'Preview profile')}
                className="max-w-36 rounded-lg border border-[#e7e2ee] bg-white px-2 py-2 text-xs" disabled={busy}
                value={currentUser.id} onChange={event => selectPreviewProfile(event.target.value)}>
                {profiles.filter(p => p.role === currentUser.role).map(p => <option key={p.id} value={p.id}>{p.business_name || p.name}</option>)}
              </select>}
              {currentUser?.role === 'worker' && <HeaderProfile workerId={currentUser.id} live={mode === 'supabase-live'} active={pathname === '/profile'} label={t('ကိုယ်ရေးအချက်အလက်', 'Profile')} />}
              {currentUser && <Button variant="ghost" size="sm" title={t('အကောင့်မှ ထွက်ရန်', 'Sign out')} onClick={async () => { await signOut(); router.push('/') }}>
                <LogOut className="h-4 w-4" /><span className="hidden sm:inline">{currentUser.name}</span>
              </Button>}
              {!currentUser && <Link href="/sign-in" className="text-sm font-semibold text-[#5b34b4]">{t('ဝင်ရောက်ရန်', 'Sign in')}</Link>}
            </div>
          </header>
          {error && <div className="mx-auto mt-4 w-full max-w-6xl px-5 md:px-8">
            <div role="alert" className="flex justify-between gap-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}<button onClick={clearError} className="underline">{t('ပိတ်ရန်', 'Dismiss')}</button>
            </div>
          </div>}
          <main className={cn('mx-auto w-full max-w-6xl flex-1 px-5 md:px-8', pathname.startsWith('/learn') ? 'pt-0 pb-8 md:pb-12' : 'py-8 md:py-12')}>
            <div key={mode === 'local-preview' ? currentUser?.id : undefined}>{children}</div>
          </main>
          <footer className="border-t border-[#e7e2ee] bg-white">
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs text-[#625b6e] md:px-8">
              <span>{t('LatTwel — အလားအလာမှ အခွင့်အလမ်းဆီသို့', 'LatTwel — From Potential to Opportunity')}</span>
              {mode === 'local-preview' && <button onClick={() => { resetPreviewData(); router.push('/') }} className="text-[#5b34b4] hover:underline">
                {t('အစမ်းဒေတာ ပြန်လည်သတ်မှတ်ရန်', 'Reset preview data')}
              </button>}
            </div>
          </footer>
        </div>
      </div>
      <AssistantLauncher />
    </AssistantProvider>
  )
}

function HeaderProfile({ workerId, live, active, label }: { workerId: string; live: boolean; active: boolean; label: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let mounted = true
    async function load() {
      if (!live) {
        if (mounted) setUrl(sessionStorage.getItem('her_demo_avatar:' + workerId) ?? '')
        return
      }
      const client = createBrowserSupabaseClient()
      if (!client) return
      const { data } = await client.from('profiles').select('avatar_path').eq('id', workerId).maybeSingle()
      const signed = data?.avatar_path
        ? await client.storage.from('worker-avatars').createSignedUrl(data.avatar_path, 3600)
        : null
      if (mounted) setUrl(signed?.data?.signedUrl ?? '')
    }
    void load()
    window.addEventListener('her-avatar-updated', load)
    return () => { mounted = false; window.removeEventListener('her-avatar-updated', load) }
  }, [workerId, live])
  return <Link href="/profile" aria-label={label} aria-current={active ? 'page' : undefined}
    className={cn('order-2 ml-auto flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-[#5b34b4] md:order-none md:ml-0',
      active ? 'border-[#5b34b4] bg-[#e9dff8] text-[#4a2898]' : 'border-[#e7e2ee] bg-[#f2ecfc] text-[#5b34b4] hover:bg-[#e9dff8]')}>
    {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <UserRound size={21} strokeWidth={1.8} />}
  </Link>
}
