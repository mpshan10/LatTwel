'use client'

import type { Route } from 'next'
import Link from 'next/link'
import { useState } from 'react'
import { ArrowBigUp, CheckCircle2, MessageCircle, MessageSquare, Trash2 } from 'lucide-react'
import { FLAIR_BY_TAG } from '@/lib/circle/catalog'
import { useCircle } from '@/lib/circle/circle-store'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/utils'
import type { CirclePost } from '@/types/domain'

interface PostCardProps {
  post: CirclePost
  fullContent?: boolean
  onDeleted?: () => void
}

export function PostCard({ post, fullContent = false, onDeleted }: PostCardProps) {
  const { currentUser } = useHer()
  const { togglePostUpvote, deletePost, openChatWith, busy } = useCircle()
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const flair = FLAIR_BY_TAG[post.tag] ?? FLAIR_BY_TAG.Tips
  const isOwner = currentUser?.id === post.author_id
  const communityHref = `/circle/${post.community_slug ?? 'general-lounge'}` as Route
  const postHref = `/circle/post/${post.id}` as Route

  const handleDelete = async () => {
    const ok = await deletePost(post.id)
    if (ok) {
      setConfirmingDelete(false)
      onDeleted?.()
    }
  }

  return (
    <article className="rounded-[28px] border border-[#e7e2ee] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(20,18,24,0.03)] transition-all duration-200 hover:border-[#d5cbe6]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#625b6e]">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={communityHref}
            className="inline-flex items-center gap-1 rounded-full bg-[#f2ecfc] px-2.5 py-1 font-semibold text-[#4a2898] hover:bg-[#e7dbfa] transition-colors"
          >
            c/{post.community_slug ?? 'general-lounge'}
          </Link>
          <span className="text-[#c5bdd4]">•</span>
          <span className="font-semibold text-[#141218]">{post.author_name || 'လုပ်သား'}</span>
          {post.author_is_work_ready && (
            <span
              title="Work-Ready လုပ်သား"
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Work-Ready
            </span>
          )}
          <span className="text-[#c5bdd4]">•</span>
          <span>{formatDate(post.created_at)}</span>
        </div>

        <Badge variant={flair.badgeVariant}>{flair.labelMy}</Badge>
      </div>

      <div className="mt-3 space-y-2.5">
        {fullContent ? (
          <h1 className="text-xl sm:text-2xl font-black leading-[1.45] text-[#141218]">
            {post.title}
          </h1>
        ) : (
          <Link href={postHref} className="block group">
            <h2 className="text-lg sm:text-xl font-black leading-[1.48] text-[#141218] group-hover:text-[#5b34b4] transition-colors">
              {post.title}
            </h2>
          </Link>
        )}

        <p
          className={
            fullContent
              ? 'whitespace-pre-line text-sm sm:text-base leading-[1.9] text-[#292432]'
              : 'line-clamp-3 whitespace-pre-line text-sm leading-[1.85] text-[#3f384b]'
          }
        >
          {post.content}
        </p>

        {post.image_url && (
          <div className="pt-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.image_url}
              alt={post.title}
              className="max-h-80 w-full rounded-2xl border border-[#e7e2ee] object-cover"
            />
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#f3f1f6]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void togglePostUpvote(post.id)}
            aria-pressed={Boolean(post.upvoted_by_me)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              post.upvoted_by_me
                ? 'bg-[#5b34b4] text-white'
                : 'border border-[#e7e2ee] bg-[#faf9fb] text-[#141218] hover:border-[#5b34b4] hover:text-[#5b34b4]'
            }`}
          >
            <ArrowBigUp className={`h-4 w-4 ${post.upvoted_by_me ? 'fill-current' : ''}`} />
            <span>{post.likes_count}</span>
          </button>

          <Link
            href={postHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#e7e2ee] bg-[#faf9fb] px-3.5 py-1.5 text-xs font-semibold text-[#493b60] hover:border-[#5b34b4] hover:text-[#5b34b4] transition-colors"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>{post.comments_count} မှတ်ချက်</span>
          </Link>

          {!isOwner && (
            <button
              type="button"
              onClick={() => openChatWith(post.author_id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#e7e2ee] bg-[#faf9fb] px-3.5 py-1.5 text-xs font-semibold text-[#4a2898] hover:border-[#5b34b4] hover:bg-[#f2ecfc] transition-colors cursor-pointer"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>စကားပြောရန်</span>
            </button>
          )}
        </div>

        {isOwner && !confirmingDelete && (
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#625b6e] hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>ဖျက်ရန်</span>
          </button>
        )}

        {isOwner && confirmingDelete && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-rose-700 font-medium">ဖျက်မည်လား?</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmingDelete(false)}
            >
              မဖျက်တော့ပါ
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void handleDelete()}
              className="bg-rose-600 text-white hover:bg-rose-700"
            >
              အတည်ပြု ဖျက်ရန်
            </Button>
          </div>
        )}
      </div>
    </article>
  )
}
