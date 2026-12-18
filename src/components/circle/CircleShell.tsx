'use client'

import { communityLabel } from '@/lib/circle/catalog'

import { useLanguage } from '@/lib/i18n/language-context'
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

      <div
        className={
          hideRightRail
            ? 'grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] items-start'
            : 'grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)_320px] items-start'
        }
      >
        {/* Left Communities Sidebar (Desktop) */}
        <aside className="hidden lg:block sticky top-6 space-y-5">
          <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-4 shadow-ambient space-y-4">
            <Link
              href="/circle"
              className={`flex items-center gap-2.5 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors duration-150 ${
                pathname === '/circle'
                  ? 'bg-petal-cream text-golden-ochre'
                  : 'text-espresso-ink hover:bg-linen-canvas'
              }`}
            >
              <Compass className="h-4 w-4 text-golden-ochre" />
              <span>{t('ပင်မ စကားဝိုင်း', 'Discussion Feed')}</span>
            </Link>

            <button
              type="button"
              onClick={openChatDrawer}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-full px-3 py-2.5 text-sm font-semibold text-espresso-ink transition-colors duration-150 hover:bg-linen-canvas"
            >
              <span className="inline-flex items-center gap-2.5">
                <MessageCircle className="h-4 w-4 text-golden-ochre" />
                <span>{t('မက်ဆေ့ချ်များ', 'Messages')}</span>
              </span>
              {unreadMessagesCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-honey-butter px-1.5 text-[11px] font-bold text-espresso-on-honey">
                  {unreadMessagesCount}
                </span>
              )}
            </button>

            <div className="space-y-1.5">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-warm-umber">
                {t('ပါဝင်ထားသော အသိုင်းအဝိုင်းများ', 'Joined Communities')} ({joined.length})
              </p>
              {joined.map((c) => {
                const href = `/circle/${c.slug}` as Route
                const active = pathname === href
                return (
                  <Link
                    key={c.id}
                    href={href}
                    className={`flex items-center justify-between gap-2 rounded-full px-3 py-2 text-xs font-semibold transition-colors duration-150 ${
                      active
                        ? 'bg-honey-butter text-espresso-on-honey'
                        : 'text-espresso-ink hover:bg-sandstone-band'
                    }`}
                  >
                    <span className="min-w-0 break-words leading-relaxed">{communityLabel(c, language)}</span>
                    <span
                      className={`shrink-0 inline-flex items-center gap-0.5 text-[11px] ${
                        active ? 'text-espresso-on-honey/80' : 'text-warm-umber'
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
              <div className="space-y-1.5 pt-2 border-t border-sandstone-band">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-warm-umber">
                  {t('အခြား အသိုင်းအဝိုင်းများ', 'Other Communities')} ({discover.length})
                </p>
                {discover.map((c) => {
                  const href = `/circle/${c.slug}` as Route
                  const active = pathname === href
                  return (
                    <Link
                      key={c.id}
                      href={href}
                      className={`flex items-center justify-between gap-2 rounded-full px-3 py-2 text-xs font-medium transition-colors duration-150 ${
                        active
                          ? 'bg-honey-butter text-espresso-on-honey'
                          : 'text-warm-umber hover:bg-sandstone-band hover:text-espresso-ink'
                      }`}
                    >
                      <span className="min-w-0 break-words leading-relaxed">{communityLabel(c, language)}</span>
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

        {/* Right AI လေ့လာဖော် ရှာဖွေမှု Rail (Desktop) */}
        {!hideRightRail && (
          <aside className="hidden lg:block sticky top-6">
            <PeerMatchingPanel compact />
          </aside>
        )}
      </div>
    </div>
  )
}
