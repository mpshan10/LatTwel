'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useHer } from '@/lib/data/her-store'
import type {
  AssistantAppliedMutation,
  AssistantContextHint,
  AssistantMessage,
  AssistantTurnResponse,
  PersonalSnapshot,
  UndoEntry,
} from '@/types/assistant'
import type { HouseholdItem } from '@/types/domain'

interface AssistantContextValue {
  isOpen: boolean
  busy: boolean
  lastError: string | null
  privateMode: boolean
  autoSpeak: boolean
  liveVoiceAvailable: boolean
  geminiConfigured: boolean
  messages: AssistantMessage[]
  undoStack: UndoEntry[]
  activeHint: AssistantContextHint | null
  openAssistant: (hint?: AssistantContextHint) => void
  closeAssistant: () => void
  clearAssistantError: () => void
  togglePrivateMode: () => void
  toggleAutoSpeak: () => void
  clearChat: () => void
  sendText: (text: string, hint?: AssistantContextHint) => Promise<void>
  sendAudio: (blob: Blob, mimeType: string, hint?: AssistantContextHint) => Promise<void>
  replaySpeech: (text: string) => Promise<void>
  undoLast: (entryId?: string) => Promise<void>
  toggleHouseholdDone: (itemId: string) => Promise<void>
}

const AssistantContext = createContext<AssistantContextValue | null>(null)

function buildSnapshot(
  worker: NonNullable<ReturnType<typeof useHer>['currentUser']>,
  householdItems: HouseholdItem[]
): PersonalSnapshot {
  return {
    profile: {
      busy_hours: worker.busy_hours,
      daily_minutes: worker.daily_minutes,
      daily_plan_json: worker.daily_plan_json,
      location: worker.location ?? null,
      work_mode: worker.work_mode ?? 'remote',
    },
    householdItems: householdItems.map((item) => ({ ...item })),
  }
}

function applyMutationsToSnapshot(
  prev: PersonalSnapshot,
  workerId: string,
  mutations: AssistantAppliedMutation[]
): { next: PersonalSnapshot; labels: string[] } {
  const now = new Date().toISOString()
  let nextProfile = { ...prev.profile }
  let nextItems = [...prev.householdItems]
  const labels: string[] = []

  for (const mutation of mutations) {
    if (mutation.type === 'add_household_items') {
      const added: HouseholdItem[] = mutation.items.map((item) => ({
        id: crypto.randomUUID(),
        worker_id: workerId,
        title: item.title,
        category: item.category,
        time_window: item.time_window,
        estimated_minutes: item.estimated_minutes,
        done: false,
        notes: item.notes,
        created_at: now,
        updated_at: now,
      }))
      nextItems = [...added, ...nextItems]
      labels.push(`အိမ်မှုစာရင်း ${added.length} ခု ထည့်ပြီး`)
    } else if (mutation.type === 'toggle_household_item') {
      nextItems = nextItems.map((item) =>
        item.id === mutation.itemId
          ? { ...item, done: mutation.done, updated_at: now }
          : item
      )
      labels.push('အိမ်မှုတာဝန် အခြေအနေပြောင်းပြီး')
    } else if (mutation.type === 'remove_household_item') {
      nextItems = nextItems.filter((item) => item.id !== mutation.itemId)
      labels.push('အိမ်မှုတာဝန် ဖယ်ရှားပြီး')
    } else if (mutation.type === 'update_daily_plan') {
      nextProfile = {
        ...nextProfile,
        daily_plan_json: {
          source: 'gemini',
          generatedAt: now,
          summary: mutation.summary,
          sessions: mutation.sessions,
        },
      }
      labels.push('နေ့စဉ်အစီအစဉ် ပြန်ညှိပြီး')
    } else if (mutation.type === 'update_preferences') {
      nextProfile = {
        ...nextProfile,
        ...(mutation.daily_minutes !== undefined
          ? { daily_minutes: mutation.daily_minutes }
          : {}),
        ...(mutation.busy_hours !== undefined
          ? { busy_hours: mutation.busy_hours }
          : {}),
        ...(mutation.location !== undefined
          ? { location: mutation.location }
          : {}),
        ...(mutation.work_mode !== undefined
          ? { work_mode: mutation.work_mode }
          : {}),
      }
      labels.push('ကိုယ်ရေးအချက်အလက် ပြင်ဆင်ပြီး')
    }
  }

  return {
    next: { profile: nextProfile, householdItems: nextItems },
    labels,
  }
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const {
    currentUser,
    householdItems,
    modules,
    progress,
    opportunities,
    applications,
    commitPersonalSnapshot,
  } = useHer()

  const [isOpen, setIsOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [lastError, setLastError] = useState<string | null>(null)
  const [privateMode, setPrivateMode] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [geminiConfigured, setGeminiConfigured] = useState(false)
  const [messages, setMessages] = useState<AssistantMessage[]>([])
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([])
  const [activeHint, setActiveHint] = useState<AssistantContextHint | null>(null)

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.geminiConfigured === 'boolean') {
          setGeminiConfigured(data.geminiConfigured)
        }
      })
      .catch(() => {
        // Keep false in offline/preview
      })
  }, [])

  // Clear session state on role switch or non-worker state
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'worker') {
      setIsOpen(false)
      setMessages([])
      setUndoStack([])
    }
  }, [currentUser])

  // Private Safety Mode: wipe memory on pagehide/visibility loss
  useEffect(() => {
    if (!privateMode) return
    const handleHide = () => {
      setMessages([])
      setUndoStack([])
    }
    window.addEventListener('pagehide', handleHide)
    return () => window.removeEventListener('pagehide', handleHide)
  }, [privateMode])

  const clearChat = useCallback(() => {
    setMessages([])
    setUndoStack([])
    setLastError(null)
  }, [])

  const clearAssistantError = useCallback(() => {
    setLastError(null)
  }, [])

  const togglePrivateMode = useCallback(() => {
    setPrivateMode((prev) => {
      const next = !prev
      if (!next) {
        // Leaving Private Mode wipes sensitive session messages immediately
        setMessages([])
      }
      return next
    })
  }, [])

  const toggleAutoSpeak = useCallback(() => {
    setAutoSpeak((prev) => !prev)
  }, [])

  const openAssistant = useCallback((hint?: AssistantContextHint) => {
    if (hint) setActiveHint(hint)
    setIsOpen(true)
  }, [])

  const closeAssistant = useCallback(() => {
    setIsOpen(false)
  }, [])

  const processResponse = useCallback(
    async (
      userDisplayText: string,
      response: AssistantTurnResponse
    ) => {
      if (!currentUser || currentUser.role !== 'worker') return

      let undoEntryId: string | undefined
      let mutationLabels: string[] | undefined

      if (response.appliedMutations.length > 0) {
        const prev = buildSnapshot(currentUser, householdItems)
        const { next, labels } = applyMutationsToSnapshot(
          prev,
          currentUser.id,
          response.appliedMutations
        )
        if (response.updatedDailyPlan) {
          next.profile = {
            ...next.profile,
            daily_plan_json: response.updatedDailyPlan,
          }
        }
        const ok = await commitPersonalSnapshot(next)
        if (ok) {
          const entryId = crypto.randomUUID()
          undoEntryId = entryId
          mutationLabels = labels
          setUndoStack((stack) =>
            [
              {
                id: entryId,
                label: labels.join(' · ') || 'အပြောင်းအလဲ',
                prev,
                createdAt: Date.now(),
              },
              ...stack,
            ].slice(0, 5)
          )
        }
      }

      const now = new Date().toISOString()
      const userMsg: AssistantMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        text: response.transcript || userDisplayText,
        createdAt: now,
      }
      const assistantMsg: AssistantMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: response.reply,
        createdAt: now,
        response,
        undoEntryId,
        mutationLabels,
      }
      setMessages((prev) => [...prev, userMsg, assistantMsg])

      if (autoSpeak) {
        const voiceMod = await import('@/lib/voice/turn-audio')
        void voiceMod.speakBurmeseReply(response.reply, {
          useGeminiTts: geminiConfigured,
        })
      }
    },
    [
      currentUser,
      householdItems,
      commitPersonalSnapshot,
      autoSpeak,
      geminiConfigured,
    ]
  )

  const sendText = useCallback(
    async (text: string, hint?: AssistantContextHint) => {
      const clean = text.trim()
      if (!clean || !currentUser || currentUser.role !== 'worker' || busy) return
      setBusy(true)
      setLastError(null)
      try {
        const effectiveHint = hint ?? activeHint ?? undefined
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: clean,
            history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            worker: currentUser,
            householdItems,
            modules,
            progress,
            opportunities,
            applications,
            contextHint: effectiveHint,
          }),
        })
        if (!res.ok) {
          const errJson = await res.json().catch(() => null)
          setLastError(
            errJson?.error || 'လက်ထောက်နှင့် ချိတ်ဆက်ရာတွင် အခက်အခဲရှိနေပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။'
          )
          return
        }
        const data = (await res.json()) as AssistantTurnResponse
        await processResponse(clean, data)
      } catch {
        setLastError('ကွန်ရက်ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။')
      } finally {
        setBusy(false)
      }
    },
    [
      currentUser,
      busy,
      activeHint,
      messages,
      householdItems,
      modules,
      progress,
      opportunities,
      applications,
      processResponse,
    ]
  )

  const sendAudio = useCallback(
    async (blob: Blob, mimeType: string, hint?: AssistantContextHint) => {
      if (!currentUser || currentUser.role !== 'worker' || busy) return
      setBusy(true)
      setLastError(null)
      try {
        const effectiveHint = hint ?? activeHint ?? undefined
        const ext = mimeType.includes('mp4')
          ? 'm4a'
          : mimeType.includes('ogg')
            ? 'ogg'
            : mimeType.includes('wav')
              ? 'wav'
              : 'webm'
        const form = new FormData()
        form.append('audio', blob, `voice-input.${ext}`)
        form.append(
          'payload',
          JSON.stringify({
            text: '',
            history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
            worker: currentUser,
            householdItems,
            modules,
            progress,
            opportunities,
            applications,
            contextHint: effectiveHint,
          })
        )
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          body: form,
        })
        if (!res.ok) {
          const errJson = await res.json().catch(() => null)
          setLastError(
            errJson?.error || 'အသံဖိုင် ပေးပို့ရာတွင် အခက်အခဲရှိနေပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။'
          )
          return
        }
        const data = (await res.json()) as AssistantTurnResponse
        await processResponse('🎤 (အသံဖြင့် မေးမြန်းချက်)', data)
      } catch {
        setLastError('အသံဖိုင် ပေးပို့ရာတွင် ကွန်ရက်ချိတ်ဆက်မှု မအောင်မြင်ပါ။')
      } finally {
        setBusy(false)
      }
    },
    [
      currentUser,
      busy,
      activeHint,
      messages,
      householdItems,
      modules,
      progress,
      opportunities,
      applications,
      processResponse,
    ]
  )

  const replaySpeech = useCallback(
    async (text: string) => {
      const voiceMod = await import('@/lib/voice/turn-audio')
      await voiceMod.speakBurmeseReply(text, {
        useGeminiTts: geminiConfigured,
      })
    },
    [geminiConfigured]
  )

  const undoLast = useCallback(
    async (entryId?: string) => {
      const target = entryId
        ? undoStack.find((u) => u.id === entryId)
        : undoStack[0]
      if (!target) return
      const ok = await commitPersonalSnapshot(target.prev)
      if (ok) {
        setUndoStack((prev) => prev.filter((u) => u.id !== target.id))
      }
    },
    [undoStack, commitPersonalSnapshot]
  )

  const toggleHouseholdDone = useCallback(
    async (itemId: string) => {
      if (!currentUser || currentUser.role !== 'worker') return
      const prev = buildSnapshot(currentUser, householdItems)
      const now = new Date().toISOString()
      const next: PersonalSnapshot = {
        ...prev,
        householdItems: prev.householdItems.map((item) =>
          item.id === itemId ? { ...item, done: !item.done, updated_at: now } : item
        ),
      }
      await commitPersonalSnapshot(next)
    },
    [currentUser, householdItems, commitPersonalSnapshot]
  )

  const value = useMemo<AssistantContextValue>(
    () => ({
      isOpen,
      busy,
      lastError,
      privateMode,
      autoSpeak,
      liveVoiceAvailable: geminiConfigured,
      geminiConfigured,
      messages,
      undoStack,
      activeHint,
      openAssistant,
      closeAssistant,
      clearAssistantError,
      togglePrivateMode,
      toggleAutoSpeak,
      clearChat,
      sendText,
      sendAudio,
      replaySpeech,
      undoLast,
      toggleHouseholdDone,
    }),
    [
      isOpen,
      busy,
      lastError,
      privateMode,
      autoSpeak,
      geminiConfigured,
      messages,
      undoStack,
      activeHint,
      openAssistant,
      closeAssistant,
      clearAssistantError,
      togglePrivateMode,
      toggleAutoSpeak,
      clearChat,
      sendText,
      sendAudio,
      replaySpeech,
      undoLast,
      toggleHouseholdDone,
    ]
  )

  return (
    <AssistantContext.Provider value={value}>
      {children}
    </AssistantContext.Provider>
  )
}

export function useAssistant() {
  const ctx = useContext(AssistantContext)
  if (!ctx) {
    throw new Error('useAssistant must be used inside <AssistantProvider>')
  }
  return ctx
}
