'use client'

import type { Route } from 'next'
import Link from 'next/link'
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

function InitialAvatar({ name }: { name: string }) {
  const letter = (name.trim().charAt(0) || 'L').toUpperCase()
  return (
    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#f2ecfc] text-sm font-black text-[#4a2898]">
      {letter}
    </span>
  )
}

export function PeerMatchingPanel({ compact = false }: { compact?: boolean }) {
  const { currentUser } = useHer()
  const {
    peerRecommendations,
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

  if (!currentUser) return null

  const displayedPeers = compact ? peerRecommendations.slice(0, 4) : peerRecommendations
  const displayedCommunities = compact
    ? communityRecommendations.slice(0, 3)
    : communityRecommendations

  return (
    <div className="space-y-5">
      {/* Privacy & AI Header */}
      <div className="rounded-[28px] border border-[#e7e2ee] bg-white p-5 shadow-[0_1px_2px_rgba(20,18,24,0.03)] space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#5b34b4]" />
              <h2 className="text-base font-black text-[#141218]">AI Peer Matcher</h2>
            </div>
            <p className="text-xs leading-relaxed text-[#625b6e]">
              စိတ်ဝင်စားမှုနှင့် သင်ယူမှုပန်းတိုင် တူညီသော လုပ်သားများကို AI ဖြင့် ရှာဖွေပေးထားသည်
            </p>
          </div>
          <button
            type="button"
            disabled={aiMatchLoading}
            onClick={() => void refreshAiMatches()}
            title="AI အကြံပြုချက် အသစ်ပြန်ရှာရန်"
            className="rounded-xl border border-[#e7e2ee] p-2 text-[#5b34b4] hover:bg-[#f2ecfc] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${aiMatchLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#faf9fb] px-3.5 py-2.5 border border-[#eeeaf2]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#493b60]">
            {peerMatchingEnabled ? (
              <Eye className="h-3.5 w-3.5 text-emerald-700" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-[#625b6e]" />
            )}
            <span>
              {peerMatchingEnabled ? 'Peer Matching ဖွင့်ထားသည်' : 'Peer Matching ပိတ်ထားသည်'}
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void setPeerMatchingEnabled(!peerMatchingEnabled)}
            className="text-xs font-bold text-[#5b34b4] hover:underline cursor-pointer"
          >
            {peerMatchingEnabled ? 'ခဏပိတ်ရန်' : 'ပြန်ဖွင့်ရန်'}
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#625b6e]">
          {aiMatchLoading ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#5b34b4]">
              <Sparkles className="h-3 w-3 animate-pulse" />
              Gemini AI ဖြင့် ကိုက်ညီမှု တွက်ချက်နေပါသည်...
            </span>
          ) : aiMatchSource === 'gemini' ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <Sparkles className="h-3 w-3" />
              Gemini AI မှ ကိုက်ညီမှု ရှင်းလင်းချက် ပေးထားသည်
            </span>
          ) : (
            <span>ပရိုဖိုင်ဒေတာပေါ် အခြေခံ၍ တွက်ချက်ထားသည်</span>
          )}
        </div>
      </div>

      {/* AI Matched Peers */}
      <div className="rounded-[28px] border border-[#e7e2ee] bg-white p-5 space-y-3.5 shadow-[0_1px_2px_rgba(20,18,24,0.03)]">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#5b34b4]" />
          <h3 className="text-sm font-black text-[#141218]">
            AI အကြံပြု လုပ်သားများ ({peerRecommendations.length})
          </h3>
        </div>

        {displayedPeers.length === 0 ? (
          <p className="text-xs leading-relaxed text-[#625b6e]">
            လက်ရှိတွင် ထပ်မံအကြံပြုရန် လုပ်သားအသစ် မရှိသေးပါ။
          </p>
        ) : (
          <div className="space-y-3">
            {displayedPeers.map((rec) => (
              <div
                key={rec.worker.id}
                className="rounded-2xl border border-[#eeeaf2] bg-[#faf9fb]/70 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <InitialAvatar name={rec.worker.name} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-[#141218]">
                          {rec.worker.name}
                        </p>
                        {rec.worker.is_work_ready && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                        )}
                      </div>
                      <p className="text-xs text-[#625b6e]">
                        {craftLabel(rec.worker.skill_goal)} · {rec.worker.daily_minutes} မိနစ်/နေ့
                      </p>
                      {rec.worker.location && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-[#625b6e]">
                          <MapPin className="h-3 w-3" />
                          {rec.worker.location}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge variant="default" className="shrink-0 px-2.5 py-1 text-[11px]">
                    {rec.score}% ကိုက်ညီ
                  </Badge>
                </div>

                <p className="text-xs leading-relaxed text-[#3f384b]">{rec.reasonsMy[0]}</p>

                {rec.sharedCommunities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {rec.sharedCommunities.slice(0, 2).map((slug) => (
                      <span
                        key={slug}
                        className="rounded-full bg-white border border-[#e7e2ee] px-2 py-0.5 text-[11px] font-medium text-[#493b60]"
                      >
                        c/{slug}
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
                  စကားပြောရန်
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* AI Suggested Communities */}
      {displayedCommunities.length > 0 && (
        <div className="rounded-[28px] border border-[#e7e2ee] bg-white p-5 space-y-3 shadow-[0_1px_2px_rgba(20,18,24,0.03)]">
          <h3 className="text-sm font-black text-[#141218]">AI အကြံပြု Communities</h3>
          <div className="space-y-2.5">
            {displayedCommunities.map((rec) => (
              <div
                key={rec.community.id}
                className="rounded-2xl border border-[#eeeaf2] bg-[#faf9fb]/70 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/circle/${rec.community.slug}` as Route}
                    className="text-sm font-bold text-[#141218] hover:text-[#5b34b4] truncate"
                  >
                    {rec.community.name_my}
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void joinCommunity(rec.community.id)}
                  >
                    ပါဝင်ရန်
                  </Button>
                </div>
                <p className="text-xs leading-relaxed text-[#625b6e]">{rec.reasonMy}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
