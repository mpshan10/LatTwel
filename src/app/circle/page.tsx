'use client'

import { useState, type FormEvent } from 'react'
import { Heart, HeartHandshake, Lock, Send, Upload } from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate } from '@/lib/utils'
import type { CircleTag } from '@/types/domain'

const TAGS: CircleTag[] = ['Tips', 'Wins', 'Support']

const TAG_LABELS: Record<CircleTag | 'All', string> = {
  All: 'အားလုံး',
  Tips: 'အကြံပြုချက်များ',
  Wins: 'အောင်မြင်မှုများ',
  Support: 'အားပေးကူညီမှု',
}

export default function CirclePage() {
  const {
    currentUser,
    posts,
    busy,
    switchDemoRole,
    createCirclePost,
    likeCirclePost,
  } = useHer()

  const [selectedFilter, setSelectedFilter] = useState<CircleTag | 'All'>('All')
  const [tag, setTag] = useState<CircleTag>('Wins')
  const [content, setContent] = useState('')
  const [imageFile, setImageFile] = useState<File | null>(null)

  // Q11: HER Circle is strictly a Worker-only safe space
  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
          <Lock className="h-5 w-5" />
        </div>
        <Badge>လုပ်သားများအတွက်သာ လုံခြုံသောနေရာ</Badge>
        <CardTitle>HER အသိုင်းအဝိုင်းသည် လုပ်သားများအတွက်သာ သီးသန့်ဖြစ်သည်</CardTitle>
        <CardDescription>
          အချင်းချင်း ပွင့်ပွင့်လင်းလင်း အားပေးကူညီနိုင်စေရန် လုပ်ငန်းရှင်များသည် HER အသိုင်းအဝိုင်း ပို့စ်များကို
          ဝင်ရောက်ကြည့်ရှုခွင့် မရှိပါ။ ပါဝင်ရန် လုပ်သားအကောင့်သို့ ပြောင်းပါ။
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('worker')}
          >
            လုပ်သားအကောင့်သို့ ပြောင်းရန်
          </Button>
        </div>
      </Card>
    )
  }

  const visiblePosts =
    selectedFilter === 'All'
      ? posts
      : posts.filter((post) => post.tag === selectedFilter)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!content.trim()) return
    const ok = await createCirclePost({ tag, content, imageFile })
    if (ok) {
      setContent('')
      setImageFile(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-9 animate-fade-up">
      <div className="space-y-3">
        <Badge>
          <HeartHandshake className="h-3.5 w-3.5" />
          HER အသိုင်းအဝိုင်း · လုပ်သားများအတွက်သာ
        </Badge>
        <h1 className="text-3xl md:text-4xl font-black tracking-normal leading-[1.45] text-[#141218]">
          အကြံပြုချက်များ မျှဝေပါ၊ အောင်မြင်မှုများ ဂုဏ်ပြုပါ၊ အချင်းချင်း အားပေးပါ။
        </h1>
        <p className="text-sm md:text-base leading-[1.85] text-[#625b6e]">
          သင်ယူမှု၊ မိသားစုတာဝန်နှင့် အချိန်ညှိလက်မှုလုပ်ငန်းများကို ဟန်ချက်ညီစွာ လုပ်ဆောင်နေကြသော
          လုပ်သားများအတွက် သီးသန့် လုံခြုံသော အသိုင်းအဝိုင်းဖြစ်ပါသည်။
        </p>
      </div>

      {/* Composer */}
      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {TAGS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTag(item)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold leading-normal transition-colors cursor-pointer ${
                  tag === item
                    ? 'bg-[#141218] text-white'
                    : 'bg-[#f3f1f6] text-[#625b6e] hover:text-[#141218]'
                }`}
              >
                {TAG_LABELS[item]}
              </button>
            ))}
          </div>

          <Textarea
            required
            maxLength={400}
            placeholder="လက်မှုလေ့ကျင့်နည်း အကြံပြုချက်၊ အလုပ်ပြီးမြောက်မှု အောင်မြင်ခြင်း သို့မဟုတ် အားပေးစကားများ မျှဝေပါ..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold leading-relaxed text-[#625b6e] cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-[#5b34b4]" />
              <span>{imageFile ? imageFile.name : 'လက်ရာဓာတ်ပုံ ထည့်သွင်းရန် (မထည့်လည်းရသည်)'}</span>
              <Input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <Button type="submit" variant="accent" disabled={busy}>
              <Send className="h-3.5 w-3.5" />
              အသိုင်းအဝိုင်းတွင် တင်ရန်
            </Button>
          </div>
        </form>
      </Card>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(['All', ...TAGS] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setSelectedFilter(item)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold leading-normal transition-colors cursor-pointer ${
              selectedFilter === item
                ? 'bg-[#5b34b4] text-white'
                : 'border border-[#e7e2ee] bg-white text-[#625b6e] hover:text-[#141218]'
            }`}
          >
            {TAG_LABELS[item]}
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="space-y-5">
        {visiblePosts.map((post) => (
          <Card key={post.id} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-bold leading-relaxed text-[#141218]">
                  {post.author_name || 'လုပ်သား'}
                </span>
                <Badge
                  variant={
                    post.tag === 'Wins'
                      ? 'success'
                      : post.tag === 'Tips'
                        ? 'default'
                        : 'warning'
                  }
                >
                  {TAG_LABELS[post.tag]}
                </Badge>
              </div>
              <span className="text-xs text-[#625b6e]">
                {formatDate(post.created_at)}
              </span>
            </div>

            <p className="text-sm leading-[1.9] text-[#292432]">
              {post.content}
            </p>

            {post.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.image_url}
                alt="အသိုင်းအဝိုင်း ပို့စ်ဓာတ်ပုံ"
                className="max-h-72 w-full rounded-2xl object-cover border border-[#e7e2ee]"
              />
            )}

            <div className="pt-1">
              <button
                type="button"
                onClick={() => likeCirclePost(post.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#e7e2ee] bg-[#faf9fb] px-3.5 py-1.5 text-xs font-semibold text-[#141218] hover:border-[#5b34b4] hover:text-[#5b34b4] transition-colors cursor-pointer"
              >
                <Heart className="h-3.5 w-3.5 text-[#5b34b4]" />
                {post.likes_count}
              </button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
