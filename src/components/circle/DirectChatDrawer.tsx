'use client'

import { useEffect } from 'react'
import { MessageCircle, X } from 'lucide-react'
import { useCircle } from '@/lib/circle/circle-store'
import { DirectChatWorkspace } from './DirectChatWorkspace'

export function DirectChatDrawer() {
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
        aria-label="၁-ဦးချင်း စကားပြောခန်း ဖွင့်ရန်"
        className="fixed bottom-[84px] right-4 sm:right-5 z-40 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#5b34b4] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xl transition hover:bg-[#4a2898] cursor-pointer"
      >
        <MessageCircle className="h-4 w-4 shrink-0" />
        <span>စကားပြောရန်</span>
        {unreadMessagesCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-black text-[#5b34b4]">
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
      aria-label="LatTwel ၁-ဦးချင်း စကားပြောခန်း"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeChatDrawer()
      }}
      className="fixed inset-0 z-50 flex items-end justify-end bg-black/35 p-0 sm:p-5"
    >
      <div className="flex h-[100dvh] w-full flex-col bg-white shadow-2xl overflow-hidden rounded-none sm:h-[min(84dvh,680px)] sm:w-[min(94vw,760px)] sm:rounded-[32px] sm:border sm:border-[#e7e2ee]">
        <div className="shrink-0 flex items-center justify-between border-b border-[#e7e2ee] px-4 sm:px-5 py-3.5 bg-white">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-[#5b34b4]" />
            <span className="text-sm font-black text-[#141218]">
              LatTwel ၁-ဦးချင်း စကားပြောခန်း
            </span>
          </div>
          <button
            type="button"
            onClick={closeChatDrawer}
            aria-label="စကားပြောခန်း ပိတ်ရန်"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#625b6e] hover:bg-[#f3f1f6] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden sm:p-3 bg-[#faf9fb]">
          <DirectChatWorkspace inDrawer />
        </div>
      </div>
    </div>
  )
}
