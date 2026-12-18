'use client'

import { communityLabel } from '@/lib/circle/catalog'

import { useLanguage } from '@/lib/i18n/language-context'
import type { Route } from 'next'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { AlertTriangle, ChevronDown, Compass, HeartHandshake, MessageCircle, ShieldAlert, Users, X } from 'lucide-react'
import { useCircle } from '@/lib/circle/circle-store'
import { PeerMatcherFloating } from './PeerMatcherFloating'

interface CircleShellProps {
  children: ReactNode
  hideRightRail?: boolean
}

export function CircleShell({ children, hideRightRail = false }: CircleShellProps) {
  const { language, t } = useLanguage()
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
          className="rounded-2xl border border-honey-butter bg-petal-cream p-5 text-espresso-on-honey shadow-ambient space-y-2"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 font-sans text-sm font-semibold">
              {safetyAlerts[0].type === 'crisis' ? (
                <HeartHandshake className="h-4 w-4 text-brick-error" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-espresso-on-honey" />
              )}
              <span>{t(safetyAlerts[0].titleMy, safetyAlerts[0].titleEn)}</span>
            </div>
            <button
              type="button"
              onClick={dismissSafetyAlerts}
              aria-label={t('ပိတ်ရန်', 'Close')}
              className="cursor-pointer rounded-full p-1 transition-colors duration-150 hover:bg-almond-beige focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs sm:text-sm leading-relaxed">{t(safetyAlerts[0].bodyMy, safetyAlerts[0].bodyEn)}</p>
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
          className="flex items-center justify-between gap-3 rounded-2xl border border-brick-error/30 bg-petal-cream px-4 py-3 text-sm text-brick-error"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={clearError} className="cursor-pointer rounded-full text-xs font-semibold underline transition-colors duration-150">
            {t('ပိတ်ရန်', 'Close')}
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[192px_minmax(0,1fr)] xl:gap-8 2xl:grid-cols-[204px_minmax(0,1fr)] items-start">
        {/* Left Communities Directory (Desktop) */}
        <aside className="hidden lg:block sticky top-24 pr-4 border-r border-nude-hairline/70 opacity-80 hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
          <div className="space-y-4">
            <div className="space-y-1">
              <Link
                href="/circle"
                className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs transition-colors duration-150 ${
                  pathname === '/circle'
                    ? 'bg-sandstone-band font-semibold text-espresso-ink'
                    : 'font-medium text-warm-umber hover:bg-sandstone-band/60 hover:text-espresso-ink'
                }`}
              >
                <Compass className="h-3.5 w-3.5 shrink-0 text-warm-umber" />
                <span className="truncate">{t('ပင်မ စကားဝိုင်း', 'Discussion Feed')}</span>
              </Link>

              <button
                type="button"
                onClick={openChatDrawer}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-warm-umber transition-colors duration-150 hover:bg-sandstone-band/60 hover:text-espresso-ink"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <MessageCircle className="h-3.5 w-3.5 shrink-0 text-warm-umber" />
                  <span className="truncate">{t('မက်ဆေ့ချ်များ', 'Messages')}</span>
                </span>
                {unreadMessagesCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-sandstone-band px-1.5 text-xs font-semibold tabular-nums text-espresso-ink">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
            </div>

            <div className="space-y-1 pt-2 border-t border-nude-hairline/60">
              <p className="px-2.5 pb-1 text-xs font-semibold text-warm-umber/80 tabular-nums">
                {t('ပါဝင်ထားသော အသိုင်းအဝိုင်းများ', 'Joined Communities')} ({joined.length})
              </p>
              {joined.map((c) => {
                const href = `/circle/${c.slug}` as Route
                const active = pathname === href
                return (
                  <Link
                    key={c.id}
                    href={href}
                    className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs transition-colors duration-150 ${
                      active
                        ? 'bg-sandstone-band font-semibold text-espresso-ink'
                        : 'font-medium text-warm-umber hover:bg-sandstone-band/60 hover:text-espresso-ink'
                    }`}
                  >
                    <span className="truncate">{communityLabel(c, language)}</span>
                    <span className="shrink-0 inline-flex items-center gap-1 text-xs tabular-nums text-warm-umber/80">
                      <Users className="h-3 w-3" />
                      {c.member_count ?? 0}
                    </span>
                  </Link>
                )
              })}
            </div>

            {discover.length > 0 && (
              <details className="group pt-3 border-t border-nude-hairline/60">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-1 text-xs font-semibold text-warm-umber/80 hover:text-espresso-ink [&::-webkit-details-marker]:hidden">
                  <span className="tabular-nums">{t('အခြား အသိုင်းအဝိုင်းများ', 'Other Communities')} ({discover.length})</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-open:rotate-180" />
                </summary>
                <div className="mt-1.5 space-y-1">
                  {discover.map((c) => {
                    const href = `/circle/${c.slug}` as Route
                    const active = pathname === href
                    return (
                      <Link
                        key={c.id}
                        href={href}
                        className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs transition-colors duration-150 ${
                          active
                            ? 'bg-sandstone-band font-semibold text-espresso-ink'
                            : 'font-medium text-warm-umber hover:bg-sandstone-band/60 hover:text-espresso-ink'
                        }`}
                      >
                        <span className="truncate">{communityLabel(c, language)}</span>
                        <span className="shrink-0 text-xs tabular-nums text-warm-umber/80">
                          {c.member_count ?? 0}
                        </span>
                      </Link>
                    )
                  })}
                </div>
              </details>
            )}
          </div>
        </aside>

        {/* Center Main Content */}
        <section className="min-w-0 w-full max-w-3xl mx-auto space-y-5">
          {children}
        </section>
      </div>

      {!hideRightRail && <PeerMatcherFloating />}
    </div>
  )
}
