'use client'

import { useLanguage } from '@/lib/i18n/language-context'
import { useEffect } from 'react'
import { MessageCircle, X } from 'lucide-react'
import { useCircle } from '@/lib/circle/circle-store'
import { DirectChatWorkspace } from './DirectChatWorkspace'

export function DirectChatDrawer() {
  const { t } = useLanguage()
  const {
    chatDrawerOpen,
    unreadMessagesCount,
    openChatDrawer,
    closeChatDrawer,
  } = useCircle()

  useEffect(() => {
    if (!chatDrawerOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeChatDrawer()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [chatDrawerOpen, closeChatDrawer])

  if (!chatDrawerOpen) {
    return (
      <button
        type="button"
        onClick={openChatDrawer}
        aria-label={t('၁-ဦးချင်း စကားပြောခန်း ဖွင့်ရန်', 'Open direct messages')}
        className="fixed bottom-[84px] right-4 sm:right-5 z-40 inline-flex min-h-11 items-center gap-2 rounded-full bg-honey-butter px-4 py-2.5 text-xs sm:text-sm font-bold text-espresso-on-honey shadow-elevated transition hover:bg-honey-butter-hover cursor-pointer"
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        <span>{t('စကားပြောရန်', 'Message')}</span>
        {unreadMessagesCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-creamy-ivory px-1.5 text-[11px] font-bold text-golden-ochre">
            {unreadMessagesCount}
          </span>
        )}
      </button>
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('LatTwel ၁-ဦးချင်း စကားပြောခန်း', 'LatTwel direct messages')}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeChatDrawer()
      }}
      className="fixed inset-0 z-50 flex items-end justify-end bg-espresso-ink/55 backdrop-blur-[2px] p-0 sm:p-5"
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-b-0 border-nude-hairline bg-creamy-ivory shadow-modal sm:h-[min(84dvh,680px)] sm:w-[min(94vw,760px)] sm:rounded-2xl sm:border-b">
        <div className="shrink-0 flex items-center justify-between border-b border-nude-hairline px-4 sm:px-5 py-3.5 bg-creamy-ivory">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-golden-ochre" />
            <span className="font-sans text-sm font-semibold text-espresso-ink">
              {t('LatTwel ၁-ဦးချင်း စကားပြောခန်း', 'LatTwel direct messages')}
            </span>
          </div>
          <button
            type="button"
            onClick={closeChatDrawer}
            aria-label={t('စကားပြောခန်း ပိတ်ရန်', 'Close chat')}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-warm-umber transition-colors duration-150 hover:bg-sandstone-band"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden sm:p-3 bg-linen-canvas">
          <DirectChatWorkspace inDrawer />
        </div>
      </div>
    </div>
  )
}
