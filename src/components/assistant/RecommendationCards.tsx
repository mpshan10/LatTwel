'use client'

import Link from 'next/link'
import type { Route } from 'next'
import { AssistantRecommendationSchema, type AssistantRecommendation } from '@/types/assistant'
import { useLanguage } from '@/lib/i18n/language-context'

export function RecommendationCards({ items, onNavigate }: {
  items?: AssistantRecommendation[]
  onNavigate?: () => void
}) {
  const { t } = useLanguage()
  if (!items?.length) return null
  const actions = {
    skill: t('သင်ခန်းစာများ ကြည့်မည်', 'Explore lessons'),
    course: t('စတင်လေ့လာမည်', 'Start learning'),
    opportunity: t('အလုပ်အသေးစိတ် ကြည့်မည်', 'View opportunity'),
    community: t('အသိုင်းအဝိုင်း ကြည့်မည်', 'Explore community'),
    peer: t('မက်ဆေ့ချ် ရေးမည်', 'Write a message'),
  }
  return (
    <div className="space-y-2">
      {items.map(item => {
        if (!AssistantRecommendationSchema.safeParse(item).success) return null
        return (
          <Link key={item.type + item.id} href={item.href as Route} prefetch={false}
            onClick={onNavigate}
            className="block space-y-1 rounded-2xl border border-nude-hairline bg-linen-canvas p-3 text-xs leading-relaxed break-words hover:border-golden-ochre">
            <span className="block text-sm font-semibold text-espresso-ink">{item.title}</span>
            {item.description && <span className="block text-warm-umber">{item.description}</span>}
            <span className="block text-deep-cocoa">{item.reason}</span>
            <span className="block pt-1 font-bold text-golden-ochre">{actions[item.type]} →</span>
          </Link>
        )
      })}
    </div>
  )
}
