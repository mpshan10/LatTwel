'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useState } from 'react'
import { ArrowLeft, Check, Clock, Flame, Search, TrendingUp, Users } from 'lucide-react'
import { CIRCLE_FLAIRS } from '@/lib/circle/catalog'
import { useCircle } from '@/lib/circle/circle-store'
import { filterCirclePosts, sortCirclePosts } from '@/lib/circle/ranking'
import { CircleShell } from '@/components/circle/CircleShell'
import { PostCard } from '@/components/circle/PostCard'
import { PostComposer } from '@/components/circle/PostComposer'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { CircleSort, CircleTag } from '@/types/domain'

export default function CommunityDetailPage() {
  const params = useParams<{ slug: string }>()
  const slug = params.slug

  const {
    loading,
    busy,
    communities,
    joinedCommunityIds,
    posts,
    joinCommunity,
    leaveCommunity,
  } = useCircle()

  const [sort, setSort] = useState<CircleSort>('hot')
  const [flairFilter, setFlairFilter] = useState<CircleTag | 'All'>('All')
  const [searchQuery, setSearchQuery] = useState('')

  const community = communities.find((c) => c.slug === slug)
  const isJoined = community ? joinedCommunityIds.has(community.id) : false

  if (loading) {
    return (
      <CircleShell>
        <div className="rounded-[28px] border border-[#e7e2ee] bg-white p-10 text-center text-sm text-[#625b6e]">
          အသိုင်းအဝိုင်းကို ဖွင့်နေပါသည်...
        </div>
      </CircleShell>
    )
  }

  if (!community) {
    return (
      <CircleShell>
        <div className="rounded-[28px] border border-[#e7e2ee] bg-white p-8 text-center space-y-4">
          <h1 className="text-xl font-black text-[#141218]">အသိုင်းအဝိုင်း ရှာမတွေ့ပါ</h1>
          <p className="text-sm text-[#625b6e]">
            သင်ရှာဖွေနေသော Community မရှိတော့ပါ သို့မဟုတ် လိပ်စာမှားယွင်းနေပါသည်။
          </p>
          <Link href="/circle" className="inline-block text-sm font-bold text-[#5b34b4] hover:underline">
            ← ပင်မ စကားဝိုင်းသို့ ပြန်သွားရန်
          </Link>
        </div>
      </CircleShell>
    )
  }

  const visiblePosts = sortCirclePosts(
    filterCirclePosts(posts, {
      communityId: community.id,
      flair: flairFilter,
      query: searchQuery,
    }),
    sort
  )

  return (
    <CircleShell>
      {/* Community Header */}
      <div className="overflow-hidden rounded-[32px] border border-[#e7e2ee] bg-white shadow-[0_1px_2px_rgba(20,18,24,0.03)]">
        <div className="h-3 w-full" style={{ backgroundColor: community.accent_color }} />
        <div className="p-6 sm:p-8 space-y-4">
          <Link
            href="/circle"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5b34b4] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>LatTwel အသိုင်းအဝိုင်း အားလုံးသို့</span>
          </Link>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={community.category === 'craft' ? 'default' : 'neutral'}>
                  c/{community.slug}
                </Badge>
                <span className="text-xs font-semibold text-[#625b6e]">{community.name_en}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#141218]">
                {community.name_my}
              </h1>
              <p className="text-sm leading-[1.85] text-[#493b60]">{community.description_my}</p>
            </div>

            <Button
              type="button"
              variant={isJoined ? 'outline' : 'accent'}
              disabled={busy}
              onClick={() =>
                void (isJoined ? leaveCommunity(community.id) : joinCommunity(community.id))
              }
            >
              {isJoined ? (
                <>
                  <Check className="h-4 w-4" />
                  ပါဝင်ပြီး
                </>
              ) : (
                'အသိုင်းအဝိုင်းသို့ ပါဝင်ရန်'
              )}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#f3f1f6] text-xs font-semibold text-[#625b6e]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#5b34b4]" />
              အဖွဲ့ဝင် {community.member_count ?? 0} ဦး
            </span>
            <span>•</span>
            <span>ပို့စ် {community.post_count ?? 0} ခု</span>
          </div>
        </div>
      </div>

      {/* Community-Scoped Composer */}
      <PostComposer lockedCommunityId={community.id} />

      {/* Sort & Filter Controls */}
      <div className="rounded-[24px] border border-[#e7e2ee] bg-white p-4 space-y-3 shadow-[0_1px_2px_rgba(20,18,24,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(
              [
                { key: 'hot', label: 'လူကြိုက်များ', icon: Flame },
                { key: 'new', label: 'အသစ်ဆုံး', icon: Clock },
                { key: 'top', label: 'ထိပ်တန်း', icon: TrendingUp },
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
                      ? 'bg-[#5b34b4] text-white'
                      : 'border border-[#e7e2ee] bg-white text-[#625b6e] hover:text-[#141218]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFlairFilter('All')}
              className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                flairFilter === 'All' ? 'bg-[#141218] text-white' : 'bg-[#f3f1f6] text-[#625b6e]'
              }`}
            >
              အားလုံး
            </button>
            {CIRCLE_FLAIRS.map((f) => (
              <button
                key={f.tag}
                type="button"
                onClick={() => setFlairFilter(f.tag)}
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                  flairFilter === f.tag ? 'bg-[#141218] text-white' : 'bg-[#f3f1f6] text-[#625b6e]'
                }`}
              >
                {f.labelMy}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#625b6e]" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`${community.name_my} အတွင်း ရှာဖွေရန်...`}
            className="pl-10"
          />
        </div>
      </div>

      {/* Posts */}
      {visiblePosts.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-[#dfd8ea] bg-white p-10 text-center text-sm text-[#625b6e]">
          ဤအသိုင်းအဝိုင်းတွင် ပို့စ်မရှိသေးပါ။ ပထမဆုံး ဆွေးနွေးမှုကို စတင်လိုက်ပါ။
        </div>
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </CircleShell>
  )
}
