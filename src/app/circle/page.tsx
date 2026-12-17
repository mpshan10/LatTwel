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
        <Badge>Worker-Only Safe Space</Badge>
        <CardTitle>HER Circle is private to Workers</CardTitle>
        <CardDescription>
          To keep peer support candid and safe, Vendors do not have access to
          HER Circle posts. Switch to the Worker role to join the community.
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={busy}
            onClick={() => switchDemoRole('worker')}
          >
            Switch to Worker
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
    <div className="mx-auto max-w-3xl space-y-8 animate-fade-up">
      <div className="space-y-2">
        <Badge>
          <HeartHandshake className="h-3.5 w-3.5" />
          HER Circle · Worker-Only Community
        </Badge>
        <h1 className="text-3xl md:text-5xl font-black tracking-tight text-[#141218]">
          Share tips, celebrate wins, support each other.
        </h1>
        <p className="text-sm md:text-base text-[#625b6e]">
          A safe peer space exclusively for Workers balancing learning,
          caregiving, and flexible production.
        </p>
      </div>

      {/* Composer */}
      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {TAGS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTag(item)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  tag === item
                    ? 'bg-[#141218] text-white'
                    : 'bg-[#f3f1f6] text-[#625b6e] hover:text-[#141218]'
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <Textarea
            required
            maxLength={400}
            placeholder="Share a crochet tension tip, a completed order win, or ask the circle for encouragement..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#625b6e] cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-[#5b34b4]" />
              <span>{imageFile ? imageFile.name : 'Optional progress photo'}</span>
              <Input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <Button type="submit" variant="accent" disabled={busy}>
              <Send className="h-3.5 w-3.5" />
              Post to Circle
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
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              selectedFilter === item
                ? 'bg-[#5b34b4] text-white'
                : 'border border-[#e7e2ee] bg-white text-[#625b6e] hover:text-[#141218]'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="space-y-4">
        {visiblePosts.map((post) => (
          <Card key={post.id} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="font-bold text-[#141218]">
                  {post.author_name || 'Worker'}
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
                  {post.tag}
                </Badge>
              </div>
              <span className="text-xs text-[#625b6e]">
                {formatDate(post.created_at)}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[#292432]">
              {post.content}
            </p>

            {post.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.image_url}
                alt="Circle post attachment"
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
