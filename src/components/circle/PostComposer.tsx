'use client'

import { useState, type FormEvent } from 'react'
import { PenSquare, Send, Upload, X } from 'lucide-react'
import { CIRCLE_FLAIRS } from '@/lib/circle/catalog'
import { useCircle } from '@/lib/circle/circle-store'
import { Button } from '@/components/ui/button'
import { Input, Select, Textarea } from '@/components/ui/input'
import type { CircleTag } from '@/types/domain'

interface PostComposerProps {
  lockedCommunityId?: string
  defaultCommunityId?: string
  onCreated?: (postId: string) => void
}

export function PostComposer({
  lockedCommunityId,
  defaultCommunityId,
  onCreated,
}: PostComposerProps) {
  const { communities, createPost, busy } = useCircle()

  const fallbackCommunityId =
    lockedCommunityId ||
    defaultCommunityId ||
    communities.find((c) => c.is_joined)?.id ||
    communities[0]?.id ||
    ''

  const [expanded, setExpanded] = useState(Boolean(lockedCommunityId))
  const [communityId, setCommunityId] = useState(fallbackCommunityId)
  const [tag, setTag] = useState<CircleTag>('Tips')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)

  const selectedCommunityId = lockedCommunityId || communityId || fallbackCommunityId

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!selectedCommunityId || !title.trim() || !content.trim()) return
    const postId = await createPost({
      communityId: selectedCommunityId,
      title,
      tag,
      content,
      imageFile,
    })
    if (postId) {
      setTitle('')
      setContent('')
      setImageFile(null)
      if (!lockedCommunityId) setExpanded(false)
      onCreated?.(postId)
    }
  }

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        className="flex w-full items-center gap-3 rounded-[28px] border border-[#e7e2ee] bg-white px-5 py-4 text-left text-sm text-[#625b6e] shadow-[0_1px_2px_rgba(20,18,24,0.03)] hover:border-[#5b34b4] transition-colors cursor-pointer"
      >
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f2ecfc] text-[#5b34b4]">
          <PenSquare className="h-4 w-4" />
        </span>
        <span className="font-medium">
          မေးခွန်းမေးရန်၊ လက်ရာအတွေ့အကြုံ သို့မဟုတ် သင်ယူမှုတိုးတက်မှု မျှဝေရန် ပို့စ်အသစ်ရေးပါ...
        </span>
      </button>
    )
  }

  return (
    <div className="rounded-[28px] border border-[#e7e2ee] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(20,18,24,0.03)]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-base font-black text-[#141218]">ပို့စ်အသစ် မျှဝေရန်</h3>
        {!lockedCommunityId && (
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-label="ပိတ်ရန်"
            className="rounded-lg p-1.5 text-[#625b6e] hover:bg-[#f3f1f6] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {!lockedCommunityId && (
          <label className="block space-y-1.5 text-xs font-semibold text-[#493b60]">
            <span>အသိုင်းအဝိုင်း (Community) ရွေးချယ်ပါ</span>
            <Select
              value={selectedCommunityId}
              onChange={(e) => setCommunityId(e.target.value)}
            >
              {communities.map((c) => (
                <option key={c.id} value={c.id}>
                  c/{c.slug} — {c.name_my}
                </option>
              ))}
            </Select>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {CIRCLE_FLAIRS.map((flair) => (
            <button
              key={flair.tag}
              type="button"
              onClick={() => setTag(flair.tag)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                tag === flair.tag
                  ? 'bg-[#141218] text-white'
                  : 'bg-[#f3f1f6] text-[#625b6e] hover:text-[#141218]'
              }`}
            >
              {flair.labelMy}
            </button>
          ))}
        </div>

        <Input
          required
          maxLength={160}
          placeholder="ခေါင်းစဉ်တို (ဥပမာ - ချည်သားအနားသပ် ညီအောင် ဘယ်လိုထိုးမလဲ)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <Textarea
          required
          maxLength={2000}
          rows={4}
          placeholder="သင်၏ အတွေ့အကြုံ၊ မေးခွန်း သို့မဟုတ် လက်မှုလေ့ကျင့်မှု တိုးတက်မှုကို အသေးစိတ် မျှဝေပါ..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#625b6e] cursor-pointer">
            <Upload className="h-3.5 w-3.5 text-[#5b34b4]" />
            <span className="max-w-56 truncate">
              {imageFile ? imageFile.name : 'လက်ရာဓာတ်ပုံ ထည့်ရန် (မထည့်လည်းရသည်)'}
            </span>
            <Input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
            />
          </label>

          <Button type="submit" variant="accent" disabled={busy || !title.trim() || !content.trim()}>
            <Send className="h-3.5 w-3.5" />
            {busy ? 'တင်နေပါသည်...' : 'အသိုင်းအဝိုင်းတွင် တင်ရန်'}
          </Button>
        </div>
      </form>
    </div>
  )
}
