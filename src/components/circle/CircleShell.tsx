'use client'

import type { Route } from 'next'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { AlertTriangle, Compass, HeartHandshake, MessageCircle, ShieldAlert, Users, X } from 'lucide-react'
import { useCircle } from '@/lib/circle/circle-store'
import { PeerMatchingPanel } from './PeerMatchingPanel'

interface CircleShellProps {
  children: ReactNode
  hideRightRail?: boolean
}

export function CircleShell({ children, hideRightRail = false }: CircleShellProps) {
  const pathname = usePathname()
  const {
    communities,
    joinedCommunityIds,
    unreadMessagesCount,
    openChatDrawer,
    error,
    clearError,
    safetyAlerts,
    dismissSafetyAlerts,
  } = useCircle()

  const joined = communities.filter((c) => joinedCommunityIds.has(c.id))
  const discover = communities.filter((c) => !joinedCommunityIds.has(c.id))

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Deterministic Safety Alert Banner (non-blocking) */}
      {safetyAlerts.length > 0 && (
        <div
          role="alert"
          className="rounded-[24px] border border-amber-300 bg-amber-50 p-5 text-amber-950 shadow-xs space-y-2"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 font-black text-sm">
              {safetyAlerts[0].type === 'crisis' ? (
                <HeartHandshake className="h-4 w-4 text-rose-700" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-amber-800" />
              )}
              <span>{safetyAlerts[0].titleMy}</span>
            </div>
            <button
              type="button"
              onClick={dismissSafetyAlerts}
              aria-label="ပိတ်ရန်"
              className="rounded-lg p-1 hover:bg-amber-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed">{safetyAlerts[0].bodyMy}</p>
          {safetyAlerts[0].helplines && safetyAlerts[0].helplines.length > 0 && (
            <ul className="list-disc pl-5 text-xs space-y-0.5">
              {safetyAlerts[0].helplines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={clearError} className="text-xs font-semibold underline cursor-pointer">
            ပိတ်ရန်
          </button>
        </div>
      )}

      <div
        className={
          hideRightRail
            ? 'grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] items-start'
            : 'grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)_320px] items-start'
        }
      >
        {/* Left Communities Sidebar (Desktop) */}
        <aside className="hidden lg:block sticky top-6 space-y-5">
          <div className="rounded-[28px] border border-[#e7e2ee] bg-white p-4 shadow-[0_1px_2px_rgba(20,18,24,0.03)] space-y-4">
            <Link
              href="/circle"
              className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-bold transition-colors ${
                pathname === '/circle'
                  ? 'bg-[#f2ecfc] text-[#4a2898]'
                  : 'text-[#141218] hover:bg-[#faf9fb]'
              }`}
            >
              <Compass className="h-4 w-4 text-[#5b34b4]" />
              <span>ပင်မ စကားဝိုင်း</span>
            </Link>

            <button
              type="button"
              onClick={openChatDrawer}
              className="flex w-full items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold text-[#141218] hover:bg-[#faf9fb] transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5">
                <MessageCircle className="h-4 w-4 text-[#5b34b4]" />
                <span>မက်ဆေ့ချ်များ</span>
              </span>
              {unreadMessagesCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#5b34b4] px-1.5 text-[11px] font-bold text-white">
                  {unreadMessagesCount}
                </span>
              )}
            </button>

            <div className="space-y-1.5">
              <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-[#625b6e]">
                ပါဝင်ထားသော Communities ({joined.length})
              </p>
              {joined.map((c) => {
                const href = `/circle/${c.slug}` as Route
                const active = pathname === href
                return (
                  <Link
                    key={c.id}
                    href={href}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#5b34b4] text-white'
                        : 'text-[#292432] hover:bg-[#f3f1f6]'
                    }`}
                  >
                    <span className="truncate">{c.name_my}</span>
                    <span
                      className={`shrink-0 inline-flex items-center gap-0.5 text-[11px] ${
                        active ? 'text-white/80' : 'text-[#625b6e]'
                      }`}
                    >
                      <Users className="h-3 w-3" />
                      {c.member_count ?? 0}
                    </span>
                  </Link>
                )
              })}
            </div>

            {discover.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#f3f1f6]">
                <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-[#625b6e]">
                  အခြား Communities ({discover.length})
                </p>
                {discover.map((c) => {
                  const href = `/circle/${c.slug}` as Route
                  const active = pathname === href
                  return (
                    <Link
                      key={c.id}
                      href={href}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[#5b34b4] text-white'
                          : 'text-[#625b6e] hover:bg-[#f3f1f6] hover:text-[#141218]'
                      }`}
                    >
                      <span className="truncate">{c.name_my}</span>
                      <span className="shrink-0 text-[11px]">{c.member_count ?? 0}</span>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Center Main Content */}
        <section className="min-w-0 space-y-5">{children}</section>

        {/* Right AI Peer Matching Rail (Desktop) */}
        {!hideRightRail && (
          <aside className="hidden lg:block sticky top-6">
            <PeerMatchingPanel compact />
          </aside>
        )}
      </div>
    </div>
  )
}
