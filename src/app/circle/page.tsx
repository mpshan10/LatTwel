'use client'

import { communityLabel, communityDescription } from '@/lib/circle/catalog'

import type { Route } from 'next'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { canOpenPeer } from '@/components/assistant/recommendation-links'
import {
  Check,
  Clock,
  Flame,
  HeartHandshake,
  MessageCircle,
  Search,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react'
import { CIRCLE_FLAIRS } from '@/lib/circle/catalog'
import { useCircle } from '@/lib/circle/circle-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { filterCirclePosts, sortCirclePosts } from '@/lib/circle/ranking'
import { CircleShell } from '@/components/circle/CircleShell'
import { DirectChatWorkspace } from '@/components/circle/DirectChatWorkspace'
import { PeerMatchingPanel } from '@/components/circle/PeerMatchingPanel'
import { PostCard } from '@/components/circle/PostCard'
import { PostComposer } from '@/components/circle/PostComposer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { CircleSort, CircleTag } from '@/types/domain'

type CircleTab = 'feed' | 'communities' | 'peers' | 'messages'

export default function CirclePage() {
  const { language, t } = useLanguage()
  const circle = useCircle()
  const {
    loading,
    busy,
    communities,
    joinedCommunityIds,
    posts,
    unreadMessagesCount,
    joinCommunity,
    leaveCommunity,
  } = circle

  const handledPeer = useRef(false)
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    if (loading || handledPeer.current) return
    const id = new URLSearchParams(window.location.search).get('peer')
    if (!id) return
    handledPeer.current = true
    if (canOpenPeer(id, circle)) circle.openChatWith(id)
    else setUnavailable(true)
  }, [loading, circle])

  const [tab, setTab] = useState<CircleTab>('feed')
  const [feedScope, setFeedScope] = useState<'my' | 'all'>('all')
  const [sort, setSort] = useState<CircleSort>('hot')
  const [flairFilter, setFlairFilter] = useState<CircleTag | 'All'>('All')
  const [searchQuery, setSearchQuery] = useState('')

  const visiblePosts = sortCirclePosts(
    filterCirclePosts(posts, {
      feedScope,
      joinedCommunityIds,
      flair: flairFilter,
      query: searchQuery,
    }),
    sort
  )

  return (
    <CircleShell hideRightRail={tab === 'peers' || tab === 'messages'}>
      {unavailable && (
        <p role="status" className="rounded-2xl bg-petal-cream p-4 text-sm text-espresso-ink">
          {t('ဤလေ့လာဖော်ကို လောလောဆယ် ဆက်သွယ်၍ မရပါ။', 'This learning partner is no longer available.')}
        </p>
      )}
      {/* Hero Header */}
      <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-5 sm:p-6 shadow-ambient space-y-4">
        <div className="space-y-2.5">
          <Badge>
            <HeartHandshake className="h-3.5 w-3.5" />
            {t('LatTwel အသိုင်းအဝိုင်း · လုပ်သားများအတွက်သာ', 'LatTwel Circle · Workers Only')}
          </Badge>
          <h1 className="text-balance font-display text-2xl font-bold leading-[1.35] tracking-tight text-espresso-ink sm:text-[2rem]">
            {t(
              'စိတ်ဝင်စားရာ အသိုင်းအဝိုင်း များတွင် ဆွေးနွေးပါ၊ လေ့လာဖော်များ ရှာဖွေပါ။',
              'Discuss in Communities and find compatible Learning Partners.'
            )}
          </h1>
          <p className="max-w-prose text-[15px] leading-relaxed text-warm-umber">
            {t(
              'လက်မှုပညာ မေးခွန်းများ၊ သင်ယူမှုတိုးတက်မှုနှင့် အတွေ့အကြုံများ မျှဝေရင်း သင်နှင့်ကိုက်ညီသော လေ့လာဖော်များနှင့် ချိတ်ဆက်နိုင်ပါသည်။',
              'Share craft tips, learning progress, and wins while connecting with compatible Learning Partners.'
            )}
          </p>
        </div>

        {/* Top View Switcher */}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => setTab('feed')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'feed'
                ? 'bg-honey-butter text-espresso-on-honey'
                : 'bg-sandstone-band text-deep-cocoa hover:bg-oatmeal-fill hover:text-espresso-ink'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>{t('ဆွေးနွေးချက်များ', 'Discussion Feed')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('communities')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer tabular-nums ${
              tab === 'communities'
                ? 'bg-honey-butter text-espresso-on-honey'
                : 'bg-sandstone-band text-deep-cocoa hover:bg-oatmeal-fill hover:text-espresso-ink'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>{t(`အသိုင်းအဝိုင်းများ (${communities.length})`, `Communities (${communities.length})`)}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('peers')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'peers'
                ? 'bg-honey-butter text-espresso-on-honey'
                : 'bg-sandstone-band text-deep-cocoa hover:bg-oatmeal-fill hover:text-espresso-ink'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('AI လေ့လာဖော် ရှာရန်', 'Peer Matching')}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('messages')}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
              tab === 'messages'
                ? 'bg-honey-butter text-espresso-on-honey'
                : 'bg-sandstone-band text-deep-cocoa hover:bg-oatmeal-fill hover:text-espresso-ink'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>{t('မက်ဆေ့ချ်များ', 'Messages')}</span>
            {unreadMessagesCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-creamy-ivory px-1 text-xs font-bold tabular-nums text-golden-ochre">
                {unreadMessagesCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {tab === 'feed' && (
        <div className="space-y-5">
          <PostComposer />

          {/* Feed Controls — low-profile utility bar */}
          <div className="rounded-2xl border border-nude-hairline/80 bg-sandstone-band/55 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Scope */}
              <div className="flex items-center gap-1.5 rounded-full bg-sandstone-band p-1">
                <button
                  type="button"
                  onClick={() => setFeedScope('all')}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                    feedScope === 'all' ? 'bg-creamy-ivory text-espresso-ink shadow-ambient' : 'text-warm-umber'
                  }`}
                >
                  {t('အားလုံး', 'All')}
                </button>
                <button
                  type="button"
                  onClick={() => setFeedScope('my')}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors cursor-pointer ${
                    feedScope === 'my' ? 'bg-creamy-ivory text-espresso-ink shadow-ambient' : 'text-warm-umber'
                  }`}
                >
                  {t(`ကျွန်မပါဝင်ထားသော (${joinedCommunityIds.size})`, `Joined (${joinedCommunityIds.size})`)}
                </button>
              </div>

              {/* Sort */}
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { key: 'hot', label: t('လူကြိုက်များ', 'Hot'), icon: Flame },
                    { key: 'new', label: t('အသစ်ဆုံး', 'New'), icon: Clock },
                    { key: 'top', label: t('ထိပ်တန်း', 'Top'), icon: TrendingUp },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSort(item.key)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        sort === item.key
                          ? 'bg-honey-butter text-espresso-on-honey'
                          : 'border border-nude-hairline bg-creamy-ivory text-warm-umber hover:text-espresso-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Search + Flair Pills */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-warm-umber" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('ခေါင်းစဉ်၊ အကြောင်းအရာ သို့မဟုတ် အမည်ဖြင့် ရှာဖွေရန်...', 'Search by title, content, or Worker name...')}
                className="bg-creamy-ivory pl-10"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFlairFilter('All')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  flairFilter === 'All'
                    ? 'bg-honey-butter text-espresso-on-honey'
                    : 'bg-sandstone-band text-warm-umber hover:text-espresso-ink'
                }`}
              >
                {t('အမှတ်အသားအားလုံး', 'All flairs')}
              </button>
              {CIRCLE_FLAIRS.map((flair) => (
                <button
                  key={flair.tag}
                  type="button"
                  onClick={() => setFlairFilter(flair.tag)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    flairFilter === flair.tag
                      ? 'bg-honey-butter text-espresso-on-honey'
                      : 'bg-sandstone-band text-warm-umber hover:text-espresso-ink'
                  }`}
                >
                  {language === 'my' ? flair.labelMy : flair.tag}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-10 text-center text-sm text-warm-umber">
              {t('စကားဝိုင်းပို့စ်များ ဖွင့်နေပါသည်...', 'Loading Circle Posts...')}
            </div>
          ) : visiblePosts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-nude-hairline bg-creamy-ivory p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-espresso-ink">
                {t('ရွေးချယ်ထားသော စစ်ထုတ်မှုနှင့် ကိုက်ညီသော ပို့စ်မရှိသေးပါ။', 'No Circle Posts match this filter yet.')}
              </p>
              <p className="text-xs text-warm-umber">
                {t('အသိုင်းအဝိုင်းအားလုံး ကြည့်ရှုရန် ပြောင်းလဲပါ သို့မဟုတ် ပထမဆုံး ပို့စ်တစ်ခု မျှဝေပါ။', 'Switch to All Communities or share the first post.')}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {visiblePosts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'communities' && (
        <div className="grid gap-4 sm:grid-cols-2">
          {communities.map((comm) => {
            const joined = joinedCommunityIds.has(comm.id)
            return (
              <div
                key={comm.id}
                className="flex flex-col justify-between rounded-2xl border border-nude-hairline bg-creamy-ivory p-5 shadow-ambient space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/circle/${comm.slug}` as Route}
                        className="text-base font-bold text-espresso-ink hover:text-golden-ochre transition-colors"
                      >
                        {communityLabel(comm, language)}
                      </Link>
                      <p className="text-xs font-medium text-warm-umber">
                        c/{comm.slug}
                      </p>
                    </div>
                    <Badge variant={comm.category === 'craft' ? 'default' : 'neutral'}>
                      {comm.category === 'craft' ? t('လက်မှုပညာ', 'Craft') : t('အတွေ့အကြုံ', 'Life & Support')}
                    </Badge>
                  </div>
                  <p className="text-xs leading-relaxed text-deep-cocoa">{communityDescription(comm, language)}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-sandstone-band">
                  <div className="flex items-center gap-3 text-xs text-warm-umber">
                    <span>{t(`အဖွဲ့ဝင် ${comm.member_count ?? 0}`, `${comm.member_count ?? 0} members`)}</span>
                    <span>•</span>
                    <span>{t(`ပို့စ် ${comm.post_count ?? 0}`, `${comm.post_count ?? 0} posts`)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/circle/${comm.slug}` as Route}
                      className="text-xs font-bold text-golden-ochre hover:underline"
                    >
                      {t('ဖွင့်ကြည့်ရန်', 'Open')}
                    </Link>
                    <Button
                      type="button"
                      size="sm"
                      variant={joined ? 'outline' : 'accent'}
                      disabled={busy}
                      onClick={() =>
                        void (joined ? leaveCommunity(comm.id) : joinCommunity(comm.id))
                      }
                    >
                      {joined ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          {t('ပါဝင်ပြီး', 'Joined')}
                        </>
                      ) : (
                        t('ပါဝင်ရန်', 'Join')
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'peers' && <PeerMatchingPanel />}

      {tab === 'messages' && <DirectChatWorkspace />}
    </CircleShell>
  )
}
