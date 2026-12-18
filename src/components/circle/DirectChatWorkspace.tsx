'use client'

import { useLanguage } from '@/lib/i18n/language-context'
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  MessageCircle,
  Search,
  Send,
} from 'lucide-react'
import { buildChatThreads, getConversationMessages } from '@/lib/circle/chat'
import { useCircle } from '@/lib/circle/circle-store'
import { useHer } from '@/lib/data/her-store'
import { craftLabel } from '@/lib/data/craft-catalog'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { formatDate } from '@/lib/utils'

function InitialAvatar({ name, active = false }: { name: string; active?: boolean }) {
  const letter = (name.trim().charAt(0) || 'L').toUpperCase()
  return (
    <span
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
        active ? 'bg-honey-butter text-espresso-on-honey' : 'bg-petal-cream text-golden-ochre'
      }`}
    >
      {letter}
    </span>
  )
}

export function DirectChatWorkspace({
  inDrawer = false,
}: {
  inDrawer?: boolean
}) {
  const { language, t } = useLanguage()
  const { currentUser } = useHer()
  const {
    allWorkers,
    peers,
    directMessages,
    activeChatWorkerId,
    chatDraftPrefill,
    busy,
    setActiveChatWorkerId,
    clearChatDraftPrefill,
    sendDirectMessage,
    markConversationRead,
  } = useCircle()

  const [localWorkerId, setLocalWorkerId] = useState<string | null>(
    activeChatWorkerId && activeChatWorkerId !== currentUser?.id ? activeChatWorkerId : null
  )
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const endRef = useRef<HTMLDivElement | null>(null)

  const selectedWorkerId = inDrawer ? activeChatWorkerId : localWorkerId

  const selectWorker = (workerId: string | null) => {
    const safeId = workerId && workerId !== currentUser?.id ? workerId : null
    if (inDrawer) {
      setActiveChatWorkerId(safeId)
    } else {
      setLocalWorkerId(safeId)
    }
  }

  useEffect(() => {
    if (!inDrawer && activeChatWorkerId && activeChatWorkerId !== currentUser?.id) {
      setLocalWorkerId(activeChatWorkerId)
    }
  }, [inDrawer, activeChatWorkerId, currentUser?.id])

  useEffect(() => {
    if (chatDraftPrefill) {
      setDraft(chatDraftPrefill)
      clearChatDraftPrefill()
    }
  }, [chatDraftPrefill, clearChatDraftPrefill])

  const workerMap = useMemo(
    () => new Map(allWorkers.map((w) => [w.id, w])),
    [allWorkers]
  )
  const peerMap = useMemo(() => new Map(peers.map((p) => [p.id, p])), [peers])

  const threads = useMemo(() => {
    if (!currentUser) return []
    return buildChatThreads(currentUser.id, directMessages, workerMap)
  }, [currentUser, directMessages, workerMap])

  // On desktop (>=768px) only, auto-select newest existing thread if none selected
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.innerWidth < 768) return
    if (!selectedWorkerId && threads.length > 0) {
      selectWorker(threads[0].otherWorkerId)
    }
  })

  const activeMessages = useMemo(() => {
    if (!currentUser || !selectedWorkerId) return []
    return getConversationMessages(currentUser.id, selectedWorkerId, directMessages)
  }, [currentUser, selectedWorkerId, directMessages])

  useEffect(() => {
    if (selectedWorkerId) {
      void markConversationRead(selectedWorkerId)
    }
  }, [selectedWorkerId, activeMessages.length, markConversationRead])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeMessages.length, selectedWorkerId])

  if (!currentUser) return null

  const needle = search.trim().toLowerCase()
  const threadWorkerIds = new Set(threads.map((t) => t.otherWorkerId))

  const filteredThreads = threads.filter(
    (t) => !needle || t.otherWorkerName.toLowerCase().includes(needle)
  )

  // Only show a pending new-chat person in the inbox if the user explicitly clicked "စကားပြောရန်" on them
  const activeDraftWorker =
    selectedWorkerId &&
    selectedWorkerId !== currentUser.id &&
    !threadWorkerIds.has(selectedWorkerId)
      ? workerMap.get(selectedWorkerId) ?? null
      : null

  const selectedWorker =
    selectedWorkerId && selectedWorkerId !== currentUser.id
      ? workerMap.get(selectedWorkerId) ?? null
      : null
  const selectedPeer = selectedWorkerId ? peerMap.get(selectedWorkerId) : null

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault()
    if (!selectedWorkerId || selectedWorkerId === currentUser.id || !draft.trim() || busy) return
    const text = draft
    setDraft('')
    const ok = await sendDirectMessage(selectedWorkerId, text)
    if (!ok) setDraft(text)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }

  return (
    <div
      className={`grid grid-rows-[minmax(0,1fr)] min-h-0 overflow-hidden bg-creamy-ivory ${
        inDrawer
          ? 'h-full md:grid-cols-[260px_minmax(0,1fr)] sm:rounded-2xl sm:border border-nude-hairline'
          : 'h-[72dvh] min-h-[480px] max-h-[720px] md:grid-cols-[290px_minmax(0,1fr)] rounded-2xl border border-nude-hairline shadow-ambient'
      }`}
    >
      {/* Left Sidebar: Messenger-style Inbox (existing conversations + active draft only) */}
      <div
        className={`flex min-h-0 flex-col overflow-hidden border-r border-nude-hairline bg-linen-canvas/70 ${
          selectedWorker ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="shrink-0 p-4 border-b border-nude-hairline space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-sm font-bold text-espresso-ink">{t('မက်ဆေ့ချ်များ', 'Messages')}</h2>
            <span className="text-[11px] font-semibold text-warm-umber">
              {t(`စကားဝိုင်း ${threads.length} ခု`, `Conversations (${threads.length})`)}
            </span>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-warm-umber" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('စကားဝိုင်း ရှာရန်...', 'Search conversations…')}
              className="h-9 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 space-y-1.5">
          {activeDraftWorker && (
            <button
              type="button"
              onClick={() => selectWorker(activeDraftWorker.id)}
              className="flex w-full items-center gap-2.5 rounded-2xl bg-petal-cream px-2.5 py-2.5 text-left transition-colors cursor-pointer"
            >
              <InitialAvatar name={activeDraftWorker.name} active />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-bold text-espresso-ink">
                    {activeDraftWorker.name}
                  </span>
                  {activeDraftWorker.is_work_ready && (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-golden-ochre" />
                  )}
                </div>
                <p className="truncate text-[11px] font-medium text-golden-ochre">
                  {t('မက်ဆေ့ချ်အသစ် ရေးသားရန်...', 'Write a new message…')}
                </p>
              </div>
            </button>
          )}

          {filteredThreads.length === 0 && !activeDraftWorker ? (
            <div className="rounded-2xl border border-dashed border-nude-hairline bg-creamy-ivory p-4 text-center space-y-1.5 m-1">
              <p className="text-xs font-bold text-espresso-ink">{t('စကားဝိုင်း မရှိသေးပါ', 'No conversations yet')}</p>
              <p className="text-[11px] leading-relaxed text-warm-umber">
                {t('ပို့စ်၊ မှတ်ချက် သို့မဟုတ် လေ့လာဖော် ဘေးရှိ “စကားပြောရန်” ခလုတ်ကို နှိပ်၍ စတင်နိုင်ပါသည်။', 'Select Message beside a post, comment or learning partner to start a conversation.')}
              </p>
            </div>
          ) : (
            filteredThreads.map((thread) => {
              const active = selectedWorkerId === thread.otherWorkerId
              return (
                <button
                  key={thread.otherWorkerId}
                  type="button"
                  onClick={() => selectWorker(thread.otherWorkerId)}
                  className={`flex w-full items-center gap-2.5 rounded-2xl px-2.5 py-2.5 text-left transition-colors cursor-pointer ${
                    active ? 'bg-petal-cream' : 'hover:bg-creamy-ivory'
                  }`}
                >
                  <InitialAvatar name={thread.otherWorkerName} active={active} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-espresso-ink">
                        {thread.otherWorkerName}
                      </span>
                      {thread.unreadCount > 0 && (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-honey-butter px-1.5 text-[10px] font-bold text-espresso-on-honey">
                          {thread.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-warm-umber">
                      {thread.lastMessage.sender_id === currentUser.id ? t('သင်: ', 'You: ') : ''}
                      {thread.lastMessage.body}
                    </p>
                  </div>
                </button>
              )
            })
          )}
        </div>
      </div>

      {/* Right Pane: Conversation */}
      <div
        className={`flex min-h-0 flex-col overflow-hidden bg-creamy-ivory ${
          selectedWorker ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!selectedWorker ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center space-y-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-petal-cream text-golden-ochre">
              <MessageCircle className="h-6 w-6" />
            </span>
            <h3 className="text-base font-bold text-espresso-ink">
              {t('၁-ဦးချင်း စကားပြောခန်း', 'Direct messages')}
            </h3>
            <p className="max-w-sm text-xs leading-relaxed text-warm-umber">
              {t('စကားပြောထားသူတစ်ဦးကို ရွေးချယ်ပါ သို့မဟုတ် ပို့စ်၊ မှတ်ချက်နှင့် AI လေ့လာဖော် ရှာဖွေမှု မှ “စကားပြောရန်” ကို နှိပ်၍ စကားစတင်ပြောနိုင်ပါသည်။', 'Choose a conversation or select Message on a post, comment or peer match.')}

            </p>
          </div>
        ) : (
          <>
            {/* Conversation Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-nude-hairline px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => selectWorker(null)}
                  aria-label={t('စာရင်းသို့ ပြန်သွားရန်', 'Back to conversations')}
                  className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-warm-umber transition-colors duration-150 hover:bg-sandstone-band md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <InitialAvatar name={selectedWorker.name} active />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-espresso-ink">
                      {selectedWorker.name}
                    </p>
                    {selectedWorker.is_work_ready && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-golden-ochre" />
                    )}
                  </div>
                  <p className="truncate text-[11px] text-warm-umber">
                    {selectedPeer
                      ? `${craftLabel(selectedPeer.skill_goal, language)} · ${selectedPeer.daily_minutes} ${t('မိနစ်/နေ့', 'min/day')}`
                      : t('LatTwel လုပ်သား', 'LatTwel worker')}
                  </p>
                </div>
              </div>
            </div>

            {/* Messages List */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 bg-linen-canvas/50">
              {activeMessages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-nude-hairline bg-creamy-ivory p-6 text-center text-xs text-warm-umber">
                  {t(`${selectedWorker.name} ထံသို့ ပထမဆုံး နှုတ်ဆက်မက်ဆေ့ချ် ပေးပို့လိုက်ပါ။`, `Say hello to ${selectedWorker.name}.`)}
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const mine = msg.sender_id === currentUser.id
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-[1.75] shadow-ambient ${
                          mine
                            ? 'bg-honey-butter text-espresso-on-honey rounded-br-md'
                            : 'border border-nude-hairline bg-creamy-ivory text-espresso-ink rounded-bl-md'
                        }`}
                      >
                        <p className="whitespace-pre-line break-words">{msg.body}</p>
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-warm-umber">
                        <span>{formatDate(msg.created_at, language)}</span>
                        {mine &&
                          (msg.read_at ? (
                            <CheckCheck className="h-3 w-3 text-golden-ochre" />
                          ) : (
                            <Check className="h-3 w-3 text-warm-umber" />
                          ))}
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSend}
              className="shrink-0 border-t border-nude-hairline bg-creamy-ivory p-3 flex items-end gap-2"
            >
              <Textarea
                rows={1}
                maxLength={1500}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t(`${selectedWorker.name} ထံ မက်ဆေ့ချ် ရေးသားပါ...`, `Message ${selectedWorker.name}…`)}
                className="min-h-[44px] max-h-28 flex-1 resize-none"
              />
              <Button
                type="submit"
                variant="accent"
                disabled={busy || !draft.trim()}
                className="h-11 px-4 shrink-0"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{t('ပို့မည်', 'Send')}</span>
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
