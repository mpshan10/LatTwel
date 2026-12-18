'use client'

import { useLanguage } from '@/lib/i18n/language-context'
import { useState, type FormEvent } from 'react'
import { ArrowBigUp, CheckCircle2, CornerDownRight, MessageCircle, MessageSquareReply, Trash2 } from 'lucide-react'
import { buildCommentTree } from '@/lib/circle/ranking'
import { useCircle } from '@/lib/circle/circle-store'
import { useHer } from '@/lib/data/her-store'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/input'
import { formatDate } from '@/lib/utils'
import type { CircleComment } from '@/types/domain'

interface CommentThreadProps {
  postId: string
  comments: CircleComment[]
}

export function CommentThread({ postId, comments }: CommentThreadProps) {
  const { language, t } = useLanguage()
  const { currentUser } = useHer()
  const { createComment, deleteComment, toggleCommentUpvote, openChatWith, busy } = useCircle()

  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyText, setReplyText] = useState('')

  const tree = buildCommentTree(comments)

  const handleReplySubmit = async (e: FormEvent, parentId: string) => {
    e.preventDefault()
    if (!replyText.trim()) return
    const ok = await createComment({ postId, content: replyText, parentId })
    if (ok) {
      setReplyText('')
      setReplyingTo(null)
    }
  }

  const renderComment = (comment: CircleComment, isReply: boolean) => {
    const isOwner = currentUser?.id === comment.author_id && !comment.is_deleted

    return (
      <div
        key={comment.id}
        className={
          isReply
            ? 'ml-5 sm:ml-8 border-l-2 border-nude-hairline pl-4 pt-3'
            : 'rounded-2xl border border-oatmeal-fill bg-linen-canvas/60 p-4'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-warm-umber">
          <div className="flex items-center gap-2">
            <span className="font-sans font-semibold text-espresso-ink">
              {comment.is_deleted ? t('ဖျက်လိုက်သော အသုံးပြုသူ', 'Deleted user') : comment.author_name || t('လုပ်သား', 'Worker')}
            </span>
            {!comment.is_deleted && comment.author_is_work_ready && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-golden-ochre">
                <CheckCircle2 className="h-3 w-3" />
                Work-Ready
              </span>
            )}
            <span className="text-taupe-border">•</span>
            <span>{formatDate(comment.created_at, language)}</span>
          </div>

          {isOwner && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void deleteComment(comment.id)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full text-xs text-warm-umber transition-colors duration-150 hover:text-brick-error"
            >
              <Trash2 className="h-3 w-3" />
              <span>{t('ဖျက်ရန်', 'Delete')}</span>
            </button>
          )}
        </div>

        <p
          className={`mt-2 whitespace-pre-line text-sm leading-[1.85] ${
            comment.is_deleted ? 'italic text-warm-umber' : 'text-espresso-ink'
          }`}
        >
          {comment.is_deleted ? t('[ဖျက်လိုက်သော မှတ်ချက်]', '[Deleted comment]') : comment.content}
        </p>

        {!comment.is_deleted && (
          <div className="mt-2.5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => void toggleCommentUpvote(comment.id)}
              aria-pressed={Boolean(comment.upvoted_by_me)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                comment.upvoted_by_me
                  ? 'bg-honey-butter text-espresso-on-honey'
                  : 'border border-nude-hairline bg-creamy-ivory text-deep-cocoa hover:border-honey-butter-hover'
              }`}
            >
              <ArrowBigUp className={`h-3.5 w-3.5 ${comment.upvoted_by_me ? 'fill-current' : ''}`} />
              <span>{comment.upvotes_count}</span>
            </button>

            {!isReply && (
              <button
                type="button"
                onClick={() => {
                  setReplyingTo(replyingTo === comment.id ? null : comment.id)
                  setReplyText('')
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:underline"
              >
                <MessageSquareReply className="h-3.5 w-3.5" />
                <span>{t('ပြန်ကြားရန်', 'Reply')}</span>
              </button>
            )}

            {currentUser?.id !== comment.author_id && (
              <button
                type="button"
                onClick={() => openChatWith(comment.author_id)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full text-xs font-semibold text-deep-cocoa transition-colors duration-150 hover:text-golden-ochre"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>{t('စကားပြောရန်', 'Message')}</span>
              </button>
            )}
          </div>
        )}

        {!isReply && replyingTo === comment.id && (
          <form
            onSubmit={(e) => void handleReplySubmit(e, comment.id)}
            className="mt-3 space-y-2.5 rounded-2xl border border-nude-hairline bg-creamy-ivory p-3.5"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-golden-ochre">
              <CornerDownRight className="h-3.5 w-3.5" />
              <span>{language === 'my' ? `${comment.author_name || 'လုပ်သား'} ထံ ပြန်ကြားရန်` : `Reply to ${comment.author_name || 'Worker'}`}</span>
            </div>
            <Textarea
              required
              rows={2}
              maxLength={1200}
              placeholder={t('အားပေးစကား သို့မဟုတ် အကြံပြုချက် ရေးသားပါ...', 'Write a suggestion or a few words of encouragement…')}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setReplyingTo(null)}
              >
                {t('ပိတ်ရန်', 'Close')}
              </Button>
              <Button type="submit" size="sm" variant="accent" disabled={busy || !replyText.trim()}>
                {t('ပြန်ကြားမည်', 'Send reply')}
              </Button>
            </div>
          </form>
        )}
      </div>
    )
  }

  if (tree.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-nude-hairline bg-creamy-ivory p-8 text-center text-sm text-warm-umber">
        {t('မှတ်ချက်များ မရှိသေးပါ။ ပထမဆုံး အားပေးစကား သို့မဟုတ် အကြံပြုချက် ရေးသားပေးပါ။', 'No comments yet. Share a suggestion or a few words of encouragement.')}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {tree.map((node) => (
        <div key={node.id} className="space-y-1">
          {renderComment(node, false)}
          {node.replies.map((reply) => renderComment(reply, true))}
        </div>
      ))}
    </div>
  )
}
