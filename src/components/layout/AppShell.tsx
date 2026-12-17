'use client'

import type { Route } from 'next'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import {
  BarChart3,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Compass,
  HeartHandshake,
  LogOut,
  RotateCcw,
  SlidersHorizontal,
  ArrowLeftRight,
  Users,
  UserCheck,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { AssistantProvider } from '@/components/assistant/assistant-store'
import { AssistantLauncher } from '@/components/assistant/AssistantLauncher'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface NavItem {
  href: Route
  label: string
  icon: typeof Compass
}

const WORKER_NAV: NavItem[] = [
  { href: '/onboarding', label: 'စတင်သတ်မှတ်ရန်', icon: SlidersHorizontal },
  { href: '/profile' as Route, label: 'ကိုယ်ရေးအချက်အလက်', icon: UserCheck },
  { href: '/learn', label: 'သင်ယူမှုနှင့် အစီအစဉ်', icon: BookOpen },
  { href: '/opportunities', label: 'အလုပ်အခွင့်အလမ်းများ', icon: Briefcase },
  { href: '/assignments', label: 'ကျွန်မ၏ အလုပ်များ', icon: CheckCircle2 },
  { href: '/transactions', label: 'အလုပ်နှင့် ငွေစာရင်း', icon: ArrowLeftRight },
  { href: '/circle', label: 'LatTwel အသိုင်းအဝိုင်း', icon: HeartHandshake },
  { href: '/impact', label: 'အကျိုးသက်ရောက်မှု', icon: BarChart3 },
]

const VENDOR_NAV: NavItem[] = [
  { href: '/vendor', label: 'အလုပ်အခွင့်အလမ်းများ', icon: Briefcase },
  { href: '/vendor/applicants', label: 'လျှောက်ထားသူများ', icon: Users },
  { href: '/vendor/transactions', label: 'အလုပ်နှင့် ငွေစာရင်း', icon: ArrowLeftRight },
  { href: '/impact', label: 'အကျိုးသက်ရောက်မှု အစီရင်ခံစာ', icon: BarChart3 },
]

const PUBLIC_NAV: NavItem[] = [
  { href: '/', label: 'ခြုံငုံကြည့်ရန်', icon: Compass },
  { href: '/impact', label: 'အကျိုးသက်ရောက်မှု', icon: BarChart3 },
]

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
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

  const navItems =
    currentUser?.role === 'worker'
      ? WORKER_NAV
      : currentUser?.role === 'vendor'
        ? VENDOR_NAV
        : PUBLIC_NAV

  const handleQuickSwitch = async (role: 'worker' | 'vendor') => {
    const ok = await switchDemoRole(role)
    if (ok) {
      router.push(role === 'worker' ? '/learn' : '/vendor')
    }
  }

  return (
    <AssistantProvider>
    <div className="min-h-screen bg-[#faf9fb] text-[#141218] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#e7e2ee]/90 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 md:px-8">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-baseline gap-1 text-2xl font-black tracking-tighter text-[#141218] hover:opacity-80 transition-opacity"
            >
              LatTwel<span className="text-[#5b34b4]">.</span>
            </Link>

            <nav aria-label="Primary" className="hidden lg:flex flex-wrap items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon
                const active = pathname === item.href
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-[#f2ecfc] text-[#4a2898] font-semibold'
                        : 'text-[#625b6e] hover:bg-[#f3f1f6] hover:text-[#141218]'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Badge variant={mode === 'supabase-live' ? 'success' : 'neutral'}>
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  mode === 'supabase-live' ? 'bg-emerald-500' : 'bg-amber-500'
                )}
              />
              {mode === 'supabase-live' ? 'တိုက်ရိုက်ဒေတာဘေ့စ်' : 'အစမ်းကြည့်ရှုမှု'}
            </Badge>

            <div className="flex items-center rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQuickSwitch('worker')}
                className={cn(
                  'rounded-xl px-3 py-1.5 text-xs font-semibold leading-normal transition-all cursor-pointer',
                  currentUser?.role === 'worker'
                    ? 'bg-[#141218] text-white shadow-xs'
                    : 'text-[#625b6e] hover:text-[#141218]'
                )}
              >
                လုပ်သား
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQuickSwitch('vendor')}
                className={cn(
                  'rounded-xl px-3 py-1.5 text-xs font-semibold leading-normal transition-all cursor-pointer',
                  currentUser?.role === 'vendor'
                    ? 'bg-[#141218] text-white shadow-xs'
                    : 'text-[#625b6e] hover:text-[#141218]'
                )}
              >
                လုပ်ငန်းရှင်
              </button>
            </div>

            {mode === 'local-preview' && currentUser && (
              <select
                aria-label="Preview profile"
                className="max-w-40 rounded-xl border border-border bg-white px-2 py-2 text-xs font-semibold focus:ring-2 focus:ring-accent"
                disabled={busy}
                value={currentUser.id}
                onChange={event => selectPreviewProfile(event.target.value)}
              >
                {profiles.filter(p => p.role === currentUser.role).map(p => (
                  <option key={p.id} value={p.id}>{p.business_name || p.name}</option>
                ))}
              </select>
            )}
            {currentUser && (
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await signOut()
                  router.push('/')
                }}
                title="အကောင့်မှ ထွက်ရန်"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{currentUser.name}</span>
              </Button>
            )}
          </div>
        </div>

        <nav
          aria-label="Mobile Navigation"
          className="flex lg:hidden items-center gap-1 overflow-x-auto border-t border-[#e7e2ee]/70 px-4 py-2"
        >
          {navItems.map((item) => {
            const Icon = item.icon
            const active = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-[#f2ecfc] text-[#4a2898] font-semibold'
                    : 'text-[#625b6e]'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </header>

      {error && (
        <div className="mx-auto mt-4 w-full max-w-6xl px-5 md:px-8">
          <div
            role="alert"
            className="flex items-center justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-semibold underline cursor-pointer"
            >
              ပိတ်ရန်
            </button>
          </div>
        </div>
      )}

      <main className={cn('mx-auto w-full max-w-6xl flex-1 px-5 md:px-8', pathname.startsWith('/learn') ? 'pt-0 pb-8 md:pt-0 md:pb-12' : 'py-8 md:py-12')}>
        <div key={mode === 'local-preview' ? currentUser?.id : undefined}>{children}</div>
      </main>

      <footer className="border-t border-[#e7e2ee] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs leading-relaxed text-[#625b6e] md:px-8">
          <div className="flex items-center gap-2">
            <UserCheck className="h-3.5 w-3.5 text-[#5b34b4]" />
            <span>
              LatTwel — အလားအလာမှ အခွင့်အလမ်းဆီသို့ · အချိန်ညှိနိုင်သော လက်မှုအလုပ်အကိုင် ပလက်ဖောင်း (MMK)
            </span>
          </div>
          {mode === 'local-preview' && (
            <button
              type="button"
              onClick={() => {
                resetPreviewData()
                router.push('/')
              }}
              className="inline-flex items-center gap-1.5 font-semibold text-[#5b34b4] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              အစမ်းဒေတာ ပြန်လည်သတ်မှတ်ရန်
            </button>
          )}
        </div>
      </footer>
    </div>
    <AssistantLauncher />
    </AssistantProvider>
  )
}
