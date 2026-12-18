'use client'

import { useLanguage } from '@/lib/i18n/language-context'
import type { Route } from 'next'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { ArrowLeft, MessageSquare, Send } from 'lucide-react'
import { useCircle } from '@/lib/circle/circle-store'
import { CircleShell } from '@/components/circle/CircleShell'
import { CommentThread } from '@/components/circle/CommentThread'
import { PostCard } from '@/components/circle/PostCard'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'

export default function CirclePostDetailPage() {
  const { t } = useLanguage()
  const params = useParams<{ postId: string }>()
  const router = useRouter()
  const postId = params.postId

  const { loading, busy, posts, comments, createComment } = useCircle()
  const [commentText, setCommentText] = useState('')

  const post = posts.find((p) => p.id === postId)
  const postComments = comments.filter((c) => c.post_id === postId)

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!commentText.trim() || !post) return
    const ok = await createComment({ postId: post.id, content: commentText })
    if (ok) setCommentText('')
  }

  if (loading) {
    return (
      <CircleShell>
        <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-10 text-center text-sm text-warm-umber">
          {t('ပို့စ်ကို ဖွင့်နေပါသည်...', 'Loading post…')}
        </div>
      </CircleShell>
    )
  }

  if (!post) {
    return (
      <CircleShell>
        <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-8 text-center space-y-4">
          <h1 className="font-display text-xl font-bold tracking-tight text-espresso-ink">{t('ပို့စ်ကို ရှာမတွေ့ပါ', 'Post not found')}</h1>
          <p className="text-sm text-warm-umber">
            {t('ဤပို့စ်ကို ဖျက်လိုက်ပြီး ဖြစ်နိုင်ပါသည် သို့မဟုတ် လိပ်စာမှားယွင်းနေပါသည်။', 'This post may have been deleted or the link is incorrect.')}
          </p>
          <Link href="/circle" className="inline-block text-sm font-bold text-golden-ochre hover:underline">
            {t('← ပင်မ စကားဝိုင်းသို့ ပြန်သွားရန်', '← Back to discussion feed')}
          </Link>
        </div>
      </CircleShell>
    )
  }

  const backHref = `/circle/${post.community_slug ?? 'general-lounge'}` as Route

  return (
    <CircleShell>
      <div>
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-golden-ochre hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t(`c/${post.community_slug ?? 'general-lounge'} သို့ ပြန်သွားရန်`, `Back to c/${post.community_slug ?? 'general-lounge'}`)}</span>
        </Link>
      </div>

      <PostCard
        post={post}
        fullContent
        onDeleted={() => router.push(backHref)}
      />

      {/* Top-level Comment Composer */}
      <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-5 sm:p-6 shadow-ambient space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-golden-ochre" />
          <h2 className="font-sans text-base font-bold text-espresso-ink">
            {t('မှတ်ချက်များ', 'Comments')} ({post.comments_count})
          </h2>
        </div>

        <form onSubmit={handleCommentSubmit} className="space-y-3">
          <Textarea
            required
            rows={3}
            maxLength={1200}
            placeholder={t('သင်၏ အတွေ့အကြုံ၊ အကြံပြုချက် သို့မဟုတ် အားပေးစကား မျှဝေပါ...', 'Share your experience, advice or encouragement…')}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
          />
          <div className="flex justify-end">
            <Button type="submit" variant="accent" disabled={busy || !commentText.trim()}>
              <Send className="h-3.5 w-3.5" />
              {busy ? t('ပေးပို့နေပါသည်...', 'Sending…') : t('မှတ်ချက်ပေးမည်', 'Comment')}
            </Button>
          </div>
        </form>

        <div className="pt-2">
          <CommentThread postId={post.id} comments={postComments} />
        </div>
      </div>
    </CircleShell>
  )
}
