'use client'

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
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm font-black ${
        active ? 'bg-[#5b34b4] text-white' : 'bg-[#f2ecfc] text-[#4a2898]'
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
      className={`grid grid-rows-[minmax(0,1fr)] min-h-0 overflow-hidden bg-white ${
        inDrawer
          ? 'h-full md:grid-cols-[260px_minmax(0,1fr)] sm:rounded-[24px] sm:border border-[#e7e2ee]'
          : 'h-[72dvh] min-h-[480px] max-h-[720px] md:grid-cols-[290px_minmax(0,1fr)] rounded-[28px] border border-[#e7e2ee] shadow-[0_1px_2px_rgba(20,18,24,0.03)]'
      }`}
    >
      {/* Left Sidebar: Messenger-style Inbox (existing conversations + active draft only) */}
      <div
        className={`flex min-h-0 flex-col overflow-hidden border-r border-[#e7e2ee] bg-[#faf9fb]/70 ${
          selectedWorker ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="shrink-0 p-4 border-b border-[#e7e2ee] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#141218]">မက်ဆေ့ချ်များ</h2>
            <span className="text-[11px] font-semibold text-[#625b6e]">
              စကားဝိုင်း {threads.length} ခု
            </span>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#625b6e]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="စကားဝိုင်း ရှာရန်..."
              className="h-9 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 space-y-1.5">
          {activeDraftWorker && (
            <button
              type="button"
              onClick={() => selectWorker(activeDraftWorker.id)}
              className="flex w-full items-center gap-2.5 rounded-2xl bg-[#f2ecfc] px-2.5 py-2.5 text-left transition-colors cursor-pointer"
            >
              <InitialAvatar name={activeDraftWorker.name} active />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-bold text-[#141218]">
                    {activeDraftWorker.name}
                  </span>
                  {activeDraftWorker.is_work_ready && (
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-700" />
                  )}
                </div>
                <p className="truncate text-[11px] font-medium text-[#5b34b4]">
                  မက်ဆေ့ချ်အသစ် ရေးသားရန်...
                </p>
              </div>
            </button>
          )}

          {filteredThreads.length === 0 && !activeDraftWorker ? (
            <div className="rounded-2xl border border-dashed border-[#dfd8ea] bg-white p-4 text-center space-y-1.5 m-1">
              <p className="text-xs font-bold text-[#141218]">စကားဝိုင်း မရှိသေးပါ</p>
              <p className="text-[11px] leading-relaxed text-[#625b6e]">
                ပို့စ်၊ မှတ်ချက် သို့မဟုတ် Learning Partner ဘေးရှိ “စကားပြောရန်” ခလုတ်ကို နှိပ်၍ စတင်နိုင်ပါသည်။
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
                    active ? 'bg-[#f2ecfc]' : 'hover:bg-white'
                  }`}
                >
                  <InitialAvatar name={thread.otherWorkerName} active={active} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-bold text-[#141218]">
                        {thread.otherWorkerName}
                      </span>
                      {thread.unreadCount > 0 && (
                        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#5b34b4] px-1.5 text-[10px] font-bold text-white">
                          {thread.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-[#625b6e]">
                      {thread.lastMessage.sender_id === currentUser.id ? 'သင်: ' : ''}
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
        className={`flex min-h-0 flex-col overflow-hidden bg-white ${
          selectedWorker ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!selectedWorker ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center space-y-3">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f2ecfc] text-[#5b34b4]">
              <MessageCircle className="h-6 w-6" />
            </span>
            <h3 className="text-base font-black text-[#141218]">
              ၁-ဦးချင်း စကားပြောခန်း
            </h3>
            <p className="max-w-sm text-xs leading-relaxed text-[#625b6e]">
              စကားပြောထားသူတစ်ဦးကို ရွေးချယ်ပါ သို့မဟုတ် ပို့စ်၊ မှတ်ချက်နှင့် AI Peer Matching မှ
              “စကားပြောရန်” ကို နှိပ်၍ စကားစတင်ပြောနိုင်ပါသည်။
            </p>
          </div>
        ) : (
          <>
            {/* Conversation Header */}
            <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#e7e2ee] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => selectWorker(null)}
                  aria-label="စာရင်းသို့ ပြန်သွားရန်"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#625b6e] hover:bg-[#f3f1f6] md:hidden cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <InitialAvatar name={selectedWorker.name} active />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-black text-[#141218]">
                      {selectedWorker.name}
                    </p>
                    {selectedWorker.is_work_ready && (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    )}
                  </div>
                  <p className="truncate text-[11px] text-[#625b6e]">
                    {selectedPeer
                      ? `${craftLabel(selectedPeer.skill_goal)} · ${selectedPeer.daily_minutes} မိနစ်/နေ့`
                      : 'LatTwel လုပ်သား'}
                  </p>
                </div>
              </div>
            </div>

            {/* Messages List */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-3 bg-[#faf9fb]/50">
              {activeMessages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#dfd8ea] bg-white p-6 text-center text-xs text-[#625b6e]">
                  {selectedWorker.name} ထံသို့ ပထမဆုံး နှုတ်ဆက်မက်ဆေ့ချ် ပေးပို့လိုက်ပါ။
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
                        className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-[1.75] shadow-2xs ${
                          mine
                            ? 'bg-[#5b34b4] text-white rounded-br-md'
                            : 'border border-[#e7e2ee] bg-white text-[#141218] rounded-bl-md'
                        }`}
                      >
                        <p className="whitespace-pre-line break-words">{msg.body}</p>
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-[#625b6e]">
                        <span>{formatDate(msg.created_at)}</span>
                        {mine &&
                          (msg.read_at ? (
                            <CheckCheck className="h-3 w-3 text-[#5b34b4]" />
                          ) : (
                            <Check className="h-3 w-3 text-[#8b8399]" />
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
              className="shrink-0 border-t border-[#e7e2ee] bg-white p-3 flex items-end gap-2"
            >
              <Textarea
                rows={1}
                maxLength={1500}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`${selectedWorker.name} ထံ မက်ဆေ့ချ် ရေးသားပါ...`}
                className="min-h-[44px] max-h-28 flex-1 resize-none"
              />
              <Button
                type="submit"
                variant="accent"
                disabled={busy || !draft.trim()}
                className="h-11 px-4 shrink-0"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">ပို့မည်</span>
              </Button>
            </form>
          </>
        )}
      </div>
    </div>
  )
}
