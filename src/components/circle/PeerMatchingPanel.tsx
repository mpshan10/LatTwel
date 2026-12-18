'use client'

import { communityLabel, communityLabelBySlug } from '@/lib/circle/catalog'

import { useLanguage } from '@/lib/i18n/language-context'
import type { Route } from 'next'
import Link from 'next/link'
import { useState } from 'react'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  MapPin,
  MessageCircle,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react'
import { useCircle } from '@/lib/circle/circle-store'
import { useHer } from '@/lib/data/her-store'
import { craftLabel } from '@/lib/data/craft-catalog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

function InitialAvatar({ name, compact = false }: { name: string; compact?: boolean }) {
  const letter = (name.trim().charAt(0) || 'L').toUpperCase()
  if (compact) {
    return (
      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sandstone-band text-xs font-semibold text-warm-umber">
        {letter}
      </span>
    )
  }
  return (
    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-petal-cream text-sm font-bold text-golden-ochre">
      {letter}
    </span>
  )
}

export function PeerMatchingPanel({
  compact = false,
  hideTitle = false,
}: {
  compact?: boolean
  hideTitle?: boolean
}) {
  const { language, t } = useLanguage()
  const { currentUser } = useHer()
  const {
    peerRecommendations,
    communities,
    communityRecommendations,
    aiMatchLoading,
    aiMatchSource,
    peerMatchingEnabled,
    busy,
    refreshAiMatches,
    joinCommunity,
    setPeerMatchingEnabled,
    openChatWith,
  } = useCircle()

  const [showAllCompactPeers, setShowAllCompactPeers] = useState(false)

  if (!currentUser) return null

  if (compact) {
    const displayedCompactPeers = showAllCompactPeers
      ? peerRecommendations
      : peerRecommendations.slice(0, 3)
    const displayedCompactCommunities = communityRecommendations.slice(0, 3)

    return (
      <div className="space-y-4">
        {/* Whisper-quiet unboxed header */}
        <div className="space-y-2 pb-3 border-b border-nude-hairline/70">
          {hideTitle ? (
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs leading-relaxed text-deep-cocoa">
                {t('စိတ်ဝင်စားမှုနှင့် သင်ယူမှုပန်းတိုင် တူညီသော လုပ်သားများကို AI ဖြင့် ရှာဖွေပေးထားသည်', 'Find workers who share your interests and learning goals.')}
              </p>
              <button
                type="button"
                disabled={aiMatchLoading}
                onClick={() => void refreshAiMatches()}
                title={t('AI အကြံပြုချက် အသစ်ပြန်ရှာရန်', 'Refresh AI recommendations')}
                aria-label={t('AI အကြံပြုချက် အသစ်ပြန်ရှာရန်', 'Refresh AI recommendations')}
                className="shrink-0 cursor-pointer rounded-full p-1.5 text-warm-umber transition-colors duration-150 hover:bg-sandstone-band hover:text-golden-ochre disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${aiMatchLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-sans text-xs font-semibold text-warm-umber">
                  {t('AI လေ့လာဖော် ရှာဖွေစနစ်', 'AI Peer Matcher')}
                </h2>
                <button
                  type="button"
                  disabled={aiMatchLoading}
                  onClick={() => void refreshAiMatches()}
                  title={t('AI အကြံပြုချက် အသစ်ပြန်ရှာရန်', 'Refresh AI recommendations')}
                  aria-label={t('AI အကြံပြုချက် အသစ်ပြန်ရှာရန်', 'Refresh AI recommendations')}
                  className="cursor-pointer rounded-full p-1 text-warm-umber transition-colors duration-150 hover:text-golden-ochre disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${aiMatchLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <p className="text-xs leading-relaxed text-warm-umber/90">
                {t('စိတ်ဝင်စားမှုနှင့် သင်ယူမှုပန်းတိုင် တူညီသော လုပ်သားများကို AI ဖြင့် ရှာဖွေပေးထားသည်', 'Find workers who share your interests and learning goals.')}
              </p>
            </>
          )}

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-warm-umber">
              {peerMatchingEnabled ? (
                <Eye className="h-3 w-3 shrink-0 text-warm-umber" />
              ) : (
                <EyeOff className="h-3 w-3 shrink-0 text-warm-umber" />
              )}
              <span>
                {peerMatchingEnabled
                  ? t('လေ့လာဖော် ရှာဖွေမှု ဖွင့်ထားသည်', 'Peer matching is on')
                  : t('လေ့လာဖော် ရှာဖွေမှု ပိတ်ထားသည်', 'Peer matching is off')}
              </span>
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void setPeerMatchingEnabled(!peerMatchingEnabled)}
              className="cursor-pointer shrink-0 font-semibold text-golden-ochre hover:underline disabled:opacity-50"
            >
              {peerMatchingEnabled ? t('ခဏပိတ်ရန်', 'Disable') : t('ပြန်ဖွင့်ရန်', 'Enable')}
            </button>
          </div>

          <p className="text-xs text-warm-umber/80">
            {aiMatchLoading
              ? t('Gemini AI ဖြင့် ကိုက်ညီမှု တွက်ချက်နေပါသည်...', 'Gemini is finding matches…')
              : aiMatchSource === 'gemini'
                ? t('Gemini AI မှ ကိုက်ညီမှု ရှင်းလင်းချက် ပေးထားသည်', 'Match explanations by Gemini')
                : t('ပရိုဖိုင်ဒေတာပေါ် အခြေခံ၍ တွက်ချက်ထားသည်', 'Based on profile information')}
          </p>
        </div>

        {/* Unboxed Peer Recommendations */}
        <div className="space-y-1">
          <h3 className="text-xs font-semibold text-deep-cocoa tabular-nums">
            {t('AI အကြံပြု လုပ်သားများ', 'AI Recommended Peers')} ({peerRecommendations.length})
          </h3>

          {displayedCompactPeers.length === 0 ? (
            <p className="pt-1 text-xs leading-relaxed text-warm-umber">
              {t('လက်ရှိတွင် ထပ်မံအကြံပြုရန် လုပ်သားအသစ် မရှိသေးပါ။', 'No new peer recommendations yet.')}
            </p>
          ) : (
            <div>
              {displayedCompactPeers.map((rec) => (
                <div
                  key={rec.worker.id}
                  className="py-2.5 border-b border-nude-hairline/50 last:border-b-0 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <InitialAvatar name={rec.worker.name} compact />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <p className="truncate text-xs font-semibold text-espresso-ink">
                            {rec.worker.name}
                          </p>
                          {rec.worker.is_work_ready && (
                            <CheckCircle2 className="h-3 w-3 shrink-0 text-golden-ochre" />
                          )}
                        </div>
                        <p className="text-xs text-warm-umber tabular-nums">
                          {craftLabel(rec.worker.skill_goal, language)} · {rec.worker.daily_minutes} {t('မိနစ်/နေ့', 'min/day')}
                        </p>
                        {rec.worker.location && (
                          <p className="inline-flex items-center gap-1 text-xs text-warm-umber/90">
                            <MapPin className="h-2.5 w-2.5 shrink-0" />
                            <span className="truncate">{rec.worker.location}</span>
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-medium tabular-nums text-warm-umber">
                      {rec.score}%
                    </span>
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-deep-cocoa/90">
                    {rec.reasonsMy[0]}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    {rec.sharedCommunities.length > 0 ? (
                      <span className="truncate text-xs text-warm-umber/80">
                        {rec.sharedCommunities
                          .slice(0, 2)
                          .map((slug) => `c/${slug}`)
                          .join(' · ')}
                      </span>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={() => openChatWith(rec.worker.id, rec.icebreakerMy)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-golden-ochre hover:underline cursor-pointer"
                    >
                      <MessageCircle className="h-3 w-3" />
                      <span>{t('စကားပြောရန်', 'Message')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {peerRecommendations.length > 3 && (
            <button
              type="button"
              onClick={() => setShowAllCompactPeers((prev) => !prev)}
              className="pt-1 text-xs font-semibold text-warm-umber hover:text-golden-ochre hover:underline cursor-pointer tabular-nums"
            >
              {showAllCompactPeers
                ? t('အကျဉ်းချုံးရန်', 'Show less')
                : t(`နောက်ထပ် ${peerRecommendations.length - 3} ဦး ကြည့်ရန်`, `Show ${peerRecommendations.length - 3} more`)}
            </button>
          )}
        </div>

        {/* Unboxed Suggested Communities */}
        {displayedCompactCommunities.length > 0 && (
          <div className="pt-3 border-t border-nude-hairline/70 space-y-1">
            <h3 className="text-xs font-semibold text-deep-cocoa">{t('AI အကြံပြု အသိုင်းအဝိုင်းများ', 'AI Recommended Communities')}</h3>
            <div>
              {displayedCompactCommunities.map((rec) => (
                <div
                  key={rec.community.id}
                  className="py-2 border-b border-nude-hairline/50 last:border-b-0 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/circle/${rec.community.slug}` as Route}
                      className="text-xs font-semibold text-espresso-ink hover:text-golden-ochre truncate"
                    >
                      {communityLabel(rec.community, language)}
                    </Link>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void joinCommunity(rec.community.id)}
                      className="shrink-0 text-xs font-semibold text-golden-ochre hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {t('ပါဝင်ရန်', 'Join')}
                    </button>
                  </div>
                  <p className="line-clamp-2 text-xs leading-relaxed text-warm-umber">
                    {rec.reasonMy}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  const displayedPeers = peerRecommendations
  const displayedCommunities = communityRecommendations

  return (
    <div className="space-y-5">
      {/* Privacy & AI Header */}
      <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-5 shadow-ambient space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {!hideTitle && (
                <>
                  <Sparkles className="h-4 w-4 text-golden-ochre" />
                  <h2 className="font-sans text-base font-bold text-espresso-ink">
                    {t('AI လေ့လာဖော် ရှာဖွေစနစ်', 'AI Peer Matcher')}
                  </h2>
                </>
              )}
            </div>
            <p className="text-xs leading-relaxed text-warm-umber">
              {t('စိတ်ဝင်စားမှုနှင့် သင်ယူမှုပန်းတိုင် တူညီသော လုပ်သားများကို AI ဖြင့် ရှာဖွေပေးထားသည်', 'Find workers who share your interests and learning goals.')}
            </p>
          </div>
          <button
            type="button"
            disabled={aiMatchLoading}
            onClick={() => void refreshAiMatches()}
            title={t('AI အကြံပြုချက် အသစ်ပြန်ရှာရန်', 'Refresh AI recommendations')}
            className="cursor-pointer rounded-full border border-nude-hairline p-2 text-golden-ochre transition-colors duration-150 hover:bg-petal-cream disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${aiMatchLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-linen-canvas px-3.5 py-2.5 border border-oatmeal-fill">
          <div className="flex items-center gap-2 text-xs font-semibold text-deep-cocoa">
            {peerMatchingEnabled ? (
              <Eye className="h-3.5 w-3.5 text-golden-ochre" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-warm-umber" />
            )}
            <span>
              {peerMatchingEnabled ? t('လေ့လာဖော် ရှာဖွေမှု ဖွင့်ထားသည်', 'Peer matching is on') : t('လေ့လာဖော် ရှာဖွေမှု ပိတ်ထားသည်', 'Peer matching is off')}
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void setPeerMatchingEnabled(!peerMatchingEnabled)}
            className="cursor-pointer rounded-full text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:underline"
          >
            {peerMatchingEnabled ? t('ခဏပိတ်ရန်', 'Disable') : t('ပြန်ဖွင့်ရန်', 'Enable')}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs text-warm-umber">
          {aiMatchLoading ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-golden-ochre">
              <Sparkles className="h-3 w-3 animate-pulse" />
              {t('Gemini AI ဖြင့် ကိုက်ညီမှု တွက်ချက်နေပါသည်...', 'Gemini is finding matches…')}
            </span>
          ) : aiMatchSource === 'gemini' ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-golden-ochre">
              <Sparkles className="h-3 w-3" />
              {t('Gemini AI မှ ကိုက်ညီမှု ရှင်းလင်းချက် ပေးထားသည်', 'Match explanations by Gemini')}
            </span>
          ) : (
            <span>{t('ပရိုဖိုင်ဒေတာပေါ် အခြေခံ၍ တွက်ချက်ထားသည်', 'Based on profile information')}</span>
          )}
        </div>
      </div>

      {/* AI Matched Peers */}
      <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-5 space-y-3.5 shadow-ambient">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-golden-ochre" />
          <h3 className="text-sm font-bold text-espresso-ink">
            {t('AI အကြံပြု လုပ်သားများ', 'AI Recommended Peers')} ({peerRecommendations.length})
          </h3>
        </div>

        {displayedPeers.length === 0 ? (
          <p className="text-xs leading-relaxed text-warm-umber">
            {t('လက်ရှိတွင် ထပ်မံအကြံပြုရန် လုပ်သားအသစ် မရှိသေးပါ။', 'No new peer recommendations yet.')}
          </p>
        ) : (
          <div className="space-y-3">
            {displayedPeers.map((rec) => (
              <div
                key={rec.worker.id}
                className="rounded-2xl border border-oatmeal-fill bg-linen-canvas/70 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <InitialAvatar name={rec.worker.name} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-espresso-ink">
                          {rec.worker.name}
                        </p>
                        {rec.worker.is_work_ready && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-golden-ochre" />
                        )}
                      </div>
                      <p className="text-xs text-warm-umber">
                        {craftLabel(rec.worker.skill_goal, language)} · {rec.worker.daily_minutes} {t('မိနစ်/နေ့', 'min/day')}
                      </p>
                      {rec.worker.location && (
                        <p className="inline-flex items-center gap-1 text-xs text-warm-umber">
                          <MapPin className="h-3 w-3" />
                          {rec.worker.location}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge variant="default" className="shrink-0 px-2.5 py-1 text-[11px]">
                    {rec.score}% {t('ကိုက်ညီ', 'match')}
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-deep-cocoa">{rec.reasonsMy[0]}</p>

                {rec.sharedCommunities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {rec.sharedCommunities.slice(0, 2).map((slug) => (
                      <span
                        key={slug}
                        className="rounded-full bg-creamy-ivory border border-nude-hairline px-2 py-0.5 text-xs font-medium text-deep-cocoa"
                      >
                        {communityLabelBySlug(communities, slug, language)}
                      </span>
                    ))}
                  </div>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => openChatWith(rec.worker.id, rec.icebreakerMy)}
                  className="w-full"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  {t('စကားပြောရန်', 'Message')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Suggested Communities */}
      {displayedCommunities.length > 0 && (
        <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-5 space-y-3 shadow-ambient">
          <h3 className="text-sm font-bold text-espresso-ink">{t('AI အကြံပြု အသိုင်းအဝိုင်းများ', 'AI Recommended Communities')}</h3>
          <div className="space-y-2.5">
            {displayedCommunities.map((rec) => (
              <div
                key={rec.community.id}
                className="rounded-2xl border border-oatmeal-fill bg-linen-canvas/70 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/circle/${rec.community.slug}` as Route}
                    className="text-sm font-bold text-espresso-ink hover:text-golden-ochre truncate"
                  >
                    {communityLabel(rec.community, language)}
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void joinCommunity(rec.community.id)}
                  >
                    {t('ပါဝင်ရန်', 'Join')}
                  </Button>
                </div>
                <p className="text-xs leading-relaxed text-warm-umber">{rec.reasonMy}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
