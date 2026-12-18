'use client'

import { useEffect, useState } from 'react'
import { Sparkles, Users, X } from 'lucide-react'
import { useCircle } from '@/lib/circle/circle-store'
import { PeerMatchingPanel } from './PeerMatchingPanel'

export function PeerMatcherFloating() {
  const { peerRecommendations, chatDrawerOpen } = useCircle()
  const [open, setOpen] = useState(false)

  // Close floating panel on Escape
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  // Auto-close when DirectChatDrawer opens so modals never overlap
  useEffect(() => {
    if (chatDrawerOpen && open) {
      setOpen(false)
    }
  }, [chatDrawerOpen, open])

  return (
    <>
      <div
        className={`fixed bottom-[144px] right-4 lg:bottom-auto lg:top-[96px] lg:right-6 group flex items-center gap-2 ${
          open ? 'z-50' : 'z-40'
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none hidden rounded-full border border-nude-hairline bg-espresso-ink px-3 py-1.5 text-xs font-semibold text-creamy-ivory shadow-elevated opacity-0 transition-opacity duration-150 lg:inline-flex lg:group-hover:opacity-100 lg:group-focus-within:opacity-100"
        >
          AI Peer Matcher
        </span>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={open ? 'AI Peer Matcher ပိတ်ရန်' : 'AI Peer Matcher ဖွင့်ရန်'}
          title="AI Peer Matcher"
          aria-expanded={open}
          aria-haspopup="dialog"
          className={`relative inline-flex h-[52px] w-[52px] cursor-pointer items-center justify-center rounded-full border-2 shadow-elevated transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter ${
            open
              ? 'border-nude-brown bg-honey-butter text-espresso-on-honey hover:bg-honey-butter-hover'
              : 'border-honey-butter bg-nude-brown text-creamy-ivory hover:bg-nude-brown-hover'
          }`}
        >
          {open ? <X className="h-5 w-5" /> : <Users className="h-5 w-5" />}

          {!open && peerRecommendations.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-creamy-ivory bg-honey-butter px-1.5 text-[11px] font-bold tabular-nums text-espresso-on-honey shadow-ambient">
              {peerRecommendations.length}
            </span>
          )}

          {!open && (
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-0.5 rounded-full border border-honey-butter/60 bg-espresso-ink px-2 py-0.5 text-[10px] font-bold leading-none tracking-wide text-honey-butter shadow-ambient whitespace-nowrap">
              <Sparkles className="h-2.5 w-2.5" />
              <span>AI</span>
            </span>
          )}
        </button>
      </div>

      {open && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-espresso-ink/25 backdrop-blur-[1px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="AI Peer Matcher"
            className="fixed inset-x-3 bottom-4 z-50 flex max-h-[78dvh] flex-col overflow-hidden rounded-2xl border border-nude-hairline bg-creamy-ivory shadow-modal animate-fade-up sm:inset-x-auto sm:right-6 sm:w-[380px] lg:bottom-auto lg:top-[164px] lg:max-h-[min(74dvh,640px)]"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-nude-hairline bg-creamy-ivory px-4 py-3">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="h-4 w-4 shrink-0 text-golden-ochre" />
                <span className="truncate font-sans text-sm font-semibold text-espresso-ink">
                  AI Peer Matcher
                </span>
                {peerRecommendations.length > 0 && (
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-sandstone-band px-1.5 text-[11px] font-semibold tabular-nums text-deep-cocoa">
                    {peerRecommendations.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="AI Peer Matcher ပိတ်ရန်"
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-warm-umber transition-colors duration-150 hover:bg-sandstone-band focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto bg-linen-canvas p-4">
              <PeerMatchingPanel compact hideTitle />
            </div>
          </div>
        </>
      )}
    </>
  )
}
