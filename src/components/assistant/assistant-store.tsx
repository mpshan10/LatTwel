'use client'

import { historyFor, previewMatching } from './recommendation-links'
import { useLanguage } from '@/lib/i18n/language-context'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useRouter } from 'next/navigation'
import { useHer } from '@/lib/data/her-store'
import {
  extractItemReminderTime,
  isDueWithinWindow,
  isRecurringDaily,
  parseRelativeSeconds,
  playReminderChime,
  toggleDailyTag,
} from '@/lib/voice/reminders'
import type {
  AssistantAppliedMutation,
  AssistantContextHint,
  AssistantMessage,
  AssistantTurnResponse,
  PersonalSnapshot,
  UndoEntry,
} from '@/types/assistant'
import type { HouseholdItem } from '@/types/domain'

export interface ActiveReminder {
  itemId: string
  title: string
  timeLabel: string
}

export interface NextAlarmInfo {
  itemId: string
  title: string
  timeLabel: string
  minutesAway: number
  secondsAway: number
}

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
  resetHint: () => void
  activeReminders: ActiveReminder[]
  nextAlarm: NextAlarmInfo | null
  snoozedUntil: Record<string, string>
  openAssistant: (hint?: AssistantContextHint) => void
  closeAssistant: () => void
  clearAssistantError: () => void
  dismissReminder: (itemId: string) => void
  snoozeReminder: (itemId: string, minutes?: number) => void
  togglePrivateMode: () => void
  toggleAutoSpeak: () => void
  clearChat: () => void
  sendText: (text: string, hint?: AssistantContextHint) => Promise<void>
  sendAudio: (blob: Blob, mimeType: string, hint?: AssistantContextHint) => Promise<void>
  sendWithPhoto: (file: File, text?: string, hint?: AssistantContextHint) => Promise<void>
  playMorningBriefing: () => Promise<void>
  replaySpeech: (text: string) => Promise<void>
  undoLast: (entryId?: string) => Promise<void>
  toggleHouseholdDone: (itemId: string) => Promise<void>
  toggleHouseholdDaily: (itemId: string) => Promise<void>
  removeHouseholdItem: (itemId: string) => Promise<void>
  addQuickAlarm: (title: string, timeHHMM: string) => Promise<void>
  triggerVoiceAlarm: (itemId?: string) => Promise<void>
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
  mutations: AssistantAppliedMutation[],
  t: (my: string, en: string) => string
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
      labels.push(t(`အိမ်မှုစာရင်း ${added.length} ခု ထည့်ပြီး`, `Added ${added.length} household tasks`))
    } else if (mutation.type === 'toggle_household_item') {
      nextItems = nextItems.map((item) =>
        item.id === mutation.itemId
          ? { ...item, done: mutation.done, updated_at: now }
          : item
      )
      labels.push(t('အိမ်မှုတာဝန် အခြေအနေပြောင်းပြီး', 'Updated task status'))
    } else if (mutation.type === 'remove_household_item') {
      nextItems = nextItems.filter((item) => item.id !== mutation.itemId)
      labels.push(t('အိမ်မှုတာဝန် ဖယ်ရှားပြီး', 'Removed task'))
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
      labels.push(t('နေ့စဉ်အစီအစဉ် ပြန်ညှိပြီး', 'Adjusted daily plan'))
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
      labels.push(t('ကိုယ်ရေးအချက်အလက် ပြင်ဆင်ပြီး', 'Updated profile'))
    }
  }

  return {
    next: { profile: nextProfile, householdItems: nextItems },
    labels,
  }
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const { language, t } = useLanguage()
  const router = useRouter()
  const {
    currentUser,
    mode,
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
  const [activeReminders, setActiveReminders] = useState<ActiveReminder[]>([])
  const [snoozedUntil, setSnoozedUntil] = useState<Record<string, string>>({})
  const [clockTick, setClockTick] = useState(0)
  const firedKeysRef = useRef<Set<string>>(new Set())
  const relativeDeadlinesRef = useRef<Map<string, number>>(new Map())
  const relativeTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const photoUrlsRef = useRef<string[]>([])
  const snoozeTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  const lastDailyResetRef = useRef<string>('')

  const revokePhotoUrls = useCallback(() => {
    for (const url of photoUrlsRef.current) {
      URL.revokeObjectURL(url)
    }
    photoUrlsRef.current = []
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Best-effort PWA service worker registration
      })
    }
    void import('@/lib/voice/turn-audio').then((mod) => {
      mod.installAudioUnlockListener()
    })
    return () => {
      revokePhotoUrls()
      for (const t of Object.values(snoozeTimersRef.current)) {
        clearTimeout(t)
      }
      for (const t of relativeTimersRef.current.values()) {
        clearTimeout(t)
      }
      relativeTimersRef.current.clear()
    }
  }, [revokePhotoUrls])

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

  const workerId = currentUser?.role === 'worker' ? currentUser.id : null
  const owner = useRef(workerId)
  // Never carry one worker’s recommendations or pending responses to another account.
  useEffect(() => {
    if (owner.current !== workerId || !workerId) {
      owner.current = workerId
      setActiveHint(null)
      setLastError(null)
      setIsOpen(false)
      revokePhotoUrls()
      setMessages([])
      setUndoStack([])
      setActiveReminders([])
      setSnoozedUntil({})
    }
  }, [workerId, revokePhotoUrls])

  // Daily auto-reset for recurring [daily] Household Routine items
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'worker') return
    const today = new Date().toISOString().slice(0, 10)
    if (lastDailyResetRef.current === `${currentUser.id}:${today}`) return

    const staleDone = householdItems.filter(
      (item) =>
        item.done &&
        isRecurringDaily(item) &&
        item.updated_at.slice(0, 10) < today
    )
    lastDailyResetRef.current = `${currentUser.id}:${today}`
    if (staleDone.length === 0) return

    const prev = buildSnapshot(currentUser, householdItems)
    const nowIso = new Date().toISOString()
    const next: PersonalSnapshot = {
      ...prev,
      householdItems: prev.householdItems.map((item) =>
        item.done && isRecurringDaily(item) && item.updated_at.slice(0, 10) < today
          ? { ...item, done: false, updated_at: nowIso }
          : item
      ),
    }
    void commitPersonalSnapshot(next)
  }, [currentUser, householdItems, commitPersonalSnapshot])

  const speakAlarmAnnouncement = useCallback(
    async (rem: ActiveReminder) => {
      playReminderChime()
      const workerName = currentUser?.name || ''
      const spokenText = t(`မင်္ဂလာပါ ${workerName} ရှင်။ ${rem.timeLabel} အချိန်ရောက်ပါပြီ။ ${rem.title} လုပ်ဖို့ သတိပေးပါတယ်ရှင်။`, `Hello ${workerName}. It is ${rem.timeLabel}. Reminder: ${rem.title}.`)
      try {
        const voiceMod = await import('@/lib/voice/turn-audio')
        await voiceMod.speakBurmeseReply(spokenText, {
          useGeminiTts: geminiConfigured,
        })
      } catch {
        // Ignore playback error
      }
    },
    [currentUser?.name, geminiConfigured, t]
  )

  // Triple-redundant alarm scheduler:
  // 1) Exact ms setTimeout for relative-second alarms ("in 5s") & next clock alarm
  // 2) Fast interval (1s when <60s away, else 5s) with 2-minute catch-up window
  // 3) visibilitychange + focus immediate check
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'worker') return

    const triggerDue = (dueList: ActiveReminder[]) => {
      if (dueList.length === 0) return
      setActiveReminders((prev) => [
        ...dueList,
        ...prev.filter((r) => !dueList.some((n) => n.itemId === r.itemId)),
      ])
      void speakAlarmAnnouncement(dueList[0])
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted'
      ) {
        for (const rem of dueList) {
          new window.Notification(t(`LatTwel သတိပေးချက် (${rem.timeLabel})`, `LatTwel reminder (${rem.timeLabel})`), {
            body: rem.title,
          })
        }
      }
    }

    const checkNow = () => {
      const now = new Date()
      const nowMs = now.getTime()
      const currentHour = now.getHours()
      const currentMinute = now.getMinutes()
      const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

      const newlyDue: ActiveReminder[] = []

      for (const item of householdItems) {
        if (item.done) continue

        const relSecs = parseRelativeSeconds(item.time_window)
        if (relSecs !== null) {
          const deadline = relativeDeadlinesRef.current.get(item.id)
          if (deadline !== undefined && nowMs >= deadline) {
            const relKey = `rel:${item.id}:${deadline}`
            if (!firedKeysRef.current.has(relKey)) {
              firedKeysRef.current.add(relKey)
              const d = new Date(deadline)
              newlyDue.push({
                itemId: item.id,
                title: item.title,
                timeLabel: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`,
              })
            }
          }
          continue
        }

        const parsed = extractItemReminderTime(item)
        if (!parsed) continue
        if (!isDueWithinWindow(parsed, currentHour, currentMinute, 2)) continue

        if (parsed.second !== undefined) {
          const targetSec = parsed.hour24 * 3600 + parsed.minute * 60 + parsed.second
          const nowSec = currentHour * 3600 + currentMinute * 60 + now.getSeconds()
          if (nowSec < targetSec) continue
        }

        const key = `${todayKey}:${item.id}:${parsed.label}`
        if (firedKeysRef.current.has(key)) continue
        firedKeysRef.current.add(key)
        newlyDue.push({
          itemId: item.id,
          title: item.title,
          timeLabel: parsed.label,
        })
      }

      triggerDue(newlyDue)
    }

    // Arm exact setTimeout for any new relative-second items ("in 5s")
    for (const item of householdItems) {
      if (item.done) continue
      const relSecs = parseRelativeSeconds(item.time_window)
      if (relSecs === null) continue
      if (!relativeDeadlinesRef.current.has(item.id)) {
        const deadline = Date.now() + relSecs * 1000
        relativeDeadlinesRef.current.set(item.id, deadline)
        const timer = setTimeout(() => {
          relativeTimersRef.current.delete(item.id)
          checkNow()
          setClockTick((t) => t + 1)
        }, relSecs * 1000 + 40)
        relativeTimersRef.current.set(item.id, timer)
      }
    }

    // Schedule exact millisecond timeout for the next upcoming clock alarm today
    let nextTimeout: ReturnType<typeof setTimeout> | null = null
    const now = new Date()
    const nowDayMs =
      (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()) * 1000 +
      now.getMilliseconds()

    let earliestDeltaMs = Infinity
    for (const item of householdItems) {
      if (item.done || parseRelativeSeconds(item.time_window) !== null) continue
      const parsed = extractItemReminderTime(item)
      if (!parsed) continue
      const targetMs =
        (parsed.hour24 * 3600 + parsed.minute * 60 + (parsed.second ?? 0)) * 1000
      const delta = targetMs - nowDayMs
      if (delta > 0 && delta < earliestDeltaMs) {
        earliestDeltaMs = delta
      }
    }
    if (Number.isFinite(earliestDeltaMs)) {
      nextTimeout = setTimeout(() => {
        checkNow()
        setClockTick((t) => t + 1)
      }, earliestDeltaMs + 100)
    }

    checkNow()
    const hasActiveRel = householdItems.some(
      (i) => !i.done && parseRelativeSeconds(i.time_window) !== null
    )
    const interval = setInterval(
      () => {
        checkNow()
        setClockTick((t) => t + 1)
      },
      hasActiveRel ? 1000 : 5000
    )

    const onWake = () => {
      checkNow()
      setClockTick((t) => t + 1)
    }
    window.addEventListener('focus', onWake)
    document.addEventListener('visibilitychange', onWake)

    return () => {
      if (nextTimeout) clearTimeout(nextTimeout)
      clearInterval(interval)
      window.removeEventListener('focus', onWake)
      document.removeEventListener('visibilitychange', onWake)
    }
  }, [currentUser, householdItems, speakAlarmAnnouncement])

  const nextAlarm = useMemo<NextAlarmInfo | null>(() => {
    void clockTick
    if (!currentUser || currentUser.role !== 'worker') return null
    const now = new Date()
    const nowMs = now.getTime()
    const nowDaySecs =
      now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()
    let best: NextAlarmInfo | null = null

    for (const item of householdItems) {
      if (item.done) continue

      const relSecs = parseRelativeSeconds(item.time_window)
      if (relSecs !== null) {
        const deadline = relativeDeadlinesRef.current.get(item.id)
        if (deadline !== undefined) {
          const secsAway = Math.ceil((deadline - nowMs) / 1000)
          if (secsAway > 0 && (!best || secsAway < best.secondsAway)) {
            const d = new Date(deadline)
            best = {
              itemId: item.id,
              title: item.title,
              timeLabel: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`,
              minutesAway: Math.max(1, Math.ceil(secsAway / 60)),
              secondsAway: secsAway,
            }
          }
        }
        continue
      }

      const parsed = extractItemReminderTime(item)
      if (!parsed) continue
      let diffSecs =
        parsed.hour24 * 3600 + parsed.minute * 60 + (parsed.second ?? 0) - nowDaySecs
      if (diffSecs <= 0) diffSecs += 86400
      if (!best || diffSecs < best.secondsAway) {
        best = {
          itemId: item.id,
          title: item.title,
          timeLabel: parsed.label,
          minutesAway: Math.max(1, Math.ceil(diffSecs / 60)),
          secondsAway: diffSecs,
        }
      }
    }
    return best
  }, [currentUser, householdItems, clockTick])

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

  const resetHint = useCallback(() => setActiveHint(null), [])
  const clearChat = useCallback(() => {
    setActiveHint(null)
    revokePhotoUrls()
    setMessages([])
    setUndoStack([])
    setLastError(null)
  }, [revokePhotoUrls])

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

  const openAssistant = useCallback(
    (hint?: AssistantContextHint) => {
      setActiveHint(hint ?? null)
      setIsOpen(false)
      router.push('/assistant')
    },
    [router]
  )

  const closeAssistant = useCallback(() => {
    setIsOpen(false)
  }, [])

  // Only the toggle is copied from Local Preview. Never forward Circle's posts or chats.
  const requestWorker = useCallback(() => {
    if (mode !== 'local-preview' || !currentUser) return currentUser
    try {
      const saved = window.sessionStorage.getItem('lattwel_circle_state_v1')
      return { ...currentUser, peer_matching_enabled: previewMatching(saved, currentUser.peer_matching_enabled) }
    } catch {
      return { ...currentUser, peer_matching_enabled: false }
    }
  }, [currentUser, mode])

  const processResponse = useCallback(
    async (
      userDisplayText: string,
      response: AssistantTurnResponse,
      hint?: AssistantContextHint,
      imagePreviewUrl?: string
    ) => {
      if (!currentUser || currentUser.role !== 'worker' || owner.current !== currentUser.id) return

      let undoEntryId: string | undefined
      let mutationLabels: string[] | undefined

      if (response.appliedMutations.length > 0) {
        const prev = buildSnapshot(currentUser, householdItems)
        const { next, labels } = applyMutationsToSnapshot(
          prev,
          currentUser.id,
          response.appliedMutations,
          t
        )
        if (response.updatedDailyPlan) {
          next.profile = {
            ...next.profile,
            daily_plan_json: response.updatedDailyPlan,
          }
        }
        const ok = await commitPersonalSnapshot(next)
        if (owner.current !== currentUser.id) return
        if (ok) {
          const entryId = crypto.randomUUID()
          undoEntryId = entryId
          mutationLabels = labels
          setUndoStack((stack) =>
            [
              {
                id: entryId,
                label: labels.join(' · ') || t('အပြောင်းအလဲ', 'Changes'),
                prev,
                createdAt: Date.now(),
              },
              ...stack,
            ].slice(0, 5)
          )
        }
      }

      const now = new Date().toISOString()
      const matching = hint?.focusTopic === 'matching'
      const userMsg: AssistantMessage = {
        matching,
        id: crypto.randomUUID(),
        role: 'user',
        text: response.transcript || userDisplayText,
        createdAt: now,
        imagePreviewUrl,
      }
      const assistantMsg: AssistantMessage = {
        matching,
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
      t,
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
      void import('@/lib/voice/turn-audio').then((m) => m.unlockAudioNow())
      try {
        const effectiveHint = hint ?? activeHint ?? undefined
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: clean,
            language,
            history: historyFor(messages, effectiveHint),
            worker: requestWorker(),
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
            errJson?.error || t('လက်ထောက်နှင့် ချိတ်ဆက်ရာတွင် အခက်အခဲရှိနေပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။', 'Could not reach the assistant.')
          )
          return
        }
        const data = (await res.json()) as AssistantTurnResponse
        await processResponse(clean, data, effectiveHint)
      } catch {
        setLastError(t('ကွန်ရက်ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။', 'Check your network connection.'))
      } finally {
        setBusy(false)
      }
    },
    [
      currentUser,
      busy,
      activeHint,
      language,
      t,
      messages,
      householdItems,
      modules,
      progress,
      opportunities,
      applications,
      processResponse,
      requestWorker,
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
            language,
            history: historyFor(messages, effectiveHint),
            worker: requestWorker(),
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
            errJson?.error || t('အသံဖိုင် ပေးပို့ရာတွင် အခက်အခဲရှိနေပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။', 'Could not process your audio.')
          )
          return
        }
        const data = (await res.json()) as AssistantTurnResponse
        await processResponse(t('🎤 (အသံဖြင့် မေးမြန်းချက်)', '🎤 (Voice message)'), data, effectiveHint)
      } catch {
        setLastError(t('အသံဖိုင် ပေးပို့ရာတွင် ကွန်ရက်ချိတ်ဆက်မှု မအောင်မြင်ပါ။', 'Could not send the audio.'))
      } finally {
        setBusy(false)
      }
    },
    [
      currentUser,
      busy,
      activeHint,
      language,
      t,
      messages,
      householdItems,
      modules,
      progress,
      opportunities,
      applications,
      processResponse,
      requestWorker,
    ]
  )

  const sendWithPhoto = useCallback(
    async (file: File, text = '', hint?: AssistantContextHint) => {
      if (!currentUser || currentUser.role !== 'worker' || busy) return
      setBusy(true)
      setLastError(null)
      const promptText =
        text.trim() || t('ဒီလက်မှုလက်ရာ ဓာတ်ပုံကို စစ်ဆေးပြီး အကြံပြုပေးပါ။', 'Please review this photo of my craft.')
      const previewUrl = URL.createObjectURL(file)
      photoUrlsRef.current.push(previewUrl)

      try {
        const effectiveHint = hint ?? activeHint ?? undefined
        const form = new FormData()
        form.append('image', file, file.name || 'craft-photo.jpg')
        form.append(
          'payload',
          JSON.stringify({
            text: promptText,
            language,
            history: historyFor(messages, effectiveHint),
            worker: requestWorker(),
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
            errJson?.error || t('ဓာတ်ပုံ စစ်ဆေးရာတွင် အခက်အခဲရှိနေပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။', 'Could not analyze the photo.')
          )
          return
        }
        const data = (await res.json()) as AssistantTurnResponse
        await processResponse(promptText, data, effectiveHint, previewUrl)
      } catch {
        setLastError(t('ဓာတ်ပုံ ပေးပို့ရာတွင် ကွန်ရက်ချိတ်ဆက်မှု မအောင်မြင်ပါ။', 'Could not send the photo.'))
      } finally {
        setBusy(false)
      }
    },
    [
      currentUser,
      busy,
      activeHint,
      language,
      t,
      messages,
      householdItems,
      modules,
      progress,
      opportunities,
      applications,
      processResponse,
      requestWorker,
    ]
  )

  const playMorningBriefing = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'worker') return
    const pendingCount = householdItems.filter((i) => !i.done).length
    const firstTimed = householdItems
      .filter((i) => !i.done)
      .map((i) => ({ item: i, time: extractItemReminderTime(i) }))
      .find((x) => x.time !== null)
    const nextSession = currentUser.daily_plan_json?.sessions?.[0]
    const topOpp = opportunities.find((o) => o.status === 'open')

    const parts = [
      t(`မင်္ဂလာနံနက်ခင်းပါ ${currentUser.name} ရှင်။`, `Good morning, ${currentUser.name}.`),
      t(`ယနေ့ အိမ်မှုလုပ်ငန်းစဉ် ${pendingCount} ခု ရှိပါတယ်။`, `You have ${pendingCount} household tasks today.`),
      firstTimed?.time
        ? t(`${firstTimed.time.label} မှာ "${firstTimed.item.title}" သတိပေးချက် ရှိပါတယ်။`, `At ${firstTimed.time.label}, remember to do "${firstTimed.item.title}".`)
        : '',
      nextSession
        ? t(`သင်ယူမှုအတွက် ${nextSession.timeWindow} မှာ "${nextSession.title}" (${nextSession.durationMinutes} မိနစ်) စီစဉ်ထားပါတယ်။`, `At ${nextSession.timeWindow}, study "${nextSession.title}" for ${nextSession.durationMinutes} minutes.`)
        : t(`တစ်နေ့ ${currentUser.daily_minutes} မိနစ် အားလပ်ချိန်နဲ့ လေ့လာနိုင်ပါတယ်။`, `Set aside ${currentUser.daily_minutes} minutes for learning today.`),
      topOpp
        ? t(`လက်ရှိ "${topOpp.title}" (${topOpp.pay_amount_mmk.toLocaleString()} MMK) အခွင့်အလမ်းလည်း ဖွင့်ထားပါတယ်ရှင်။`, `Consider "${topOpp.title}" (${topOpp.pay_amount_mmk.toLocaleString()} MMK).`)
        : '',
    ]
      .filter(Boolean)
      .join(' ')

    const now = new Date().toISOString()
    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: parts,
        createdAt: now,
      },
    ])

    const voiceMod = await import('@/lib/voice/turn-audio')
    await voiceMod.speakBurmeseReply(parts, {
      useGeminiTts: geminiConfigured,
    })
  }, [currentUser, householdItems, opportunities, geminiConfigured, t])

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
      setActiveReminders((rems) => rems.filter((r) => r.itemId !== itemId))
    },
    [currentUser, householdItems, commitPersonalSnapshot]
  )

  const toggleHouseholdDaily = useCallback(
    async (itemId: string) => {
      if (!currentUser || currentUser.role !== 'worker') return
      const prev = buildSnapshot(currentUser, householdItems)
      const now = new Date().toISOString()
      const next: PersonalSnapshot = {
        ...prev,
        householdItems: prev.householdItems.map((item) =>
          item.id === itemId
            ? { ...item, notes: toggleDailyTag(item.notes), updated_at: now }
            : item
        ),
      }
      await commitPersonalSnapshot(next)
    },
    [currentUser, householdItems, commitPersonalSnapshot]
  )

  const removeHouseholdItem = useCallback(
    async (itemId: string) => {
      if (!currentUser || currentUser.role !== 'worker') return
      const prev = buildSnapshot(currentUser, householdItems)
      const next: PersonalSnapshot = {
        ...prev,
        householdItems: prev.householdItems.filter((item) => item.id !== itemId),
      }
      const ok = await commitPersonalSnapshot(next)
      if (ok) {
        setActiveReminders((rems) => rems.filter((r) => r.itemId !== itemId))
        setUndoStack((stack) =>
          [
            {
              id: crypto.randomUUID(),
              label: t('အိမ်မှုတာဝန် ဖယ်ရှားပြီး', 'Removed task'),
              prev,
              createdAt: Date.now(),
            },
            ...stack,
          ].slice(0, 5)
        )
      }
    },
    [currentUser, householdItems, commitPersonalSnapshot, t]
  )

  const addQuickAlarm = useCallback(
    async (title: string, timeHHMM: string) => {
      if (!currentUser || currentUser.role !== 'worker') return
      const cleanTitle = title.trim()
      if (!cleanTitle) return
      const prev = buildSnapshot(currentUser, householdItems)
      const now = new Date().toISOString()
      const next: PersonalSnapshot = {
        ...prev,
        householdItems: [
          {
            id: crypto.randomUUID(),
            worker_id: currentUser.id,
            title: cleanTitle,
            category: 'chore',
            time_window: timeHHMM,
            estimated_minutes: 15,
            done: false,
            notes: '',
            created_at: now,
            updated_at: now,
          },
          ...prev.householdItems,
        ],
      }
      await commitPersonalSnapshot(next)
    },
    [currentUser, householdItems, commitPersonalSnapshot]
  )

  const dismissReminder = useCallback((itemId: string) => {
    setActiveReminders((prev) => prev.filter((r) => r.itemId !== itemId))
  }, [])

  const snoozeReminder = useCallback(
    (itemId: string, minutes = 15) => {
      const target = activeReminders.find((r) => r.itemId === itemId)
      if (!target) return
      setActiveReminders((prev) => prev.filter((r) => r.itemId !== itemId))

      const wakeAt = new Date(Date.now() + minutes * 60_000)
      const wakeLabel = `${String(wakeAt.getHours()).padStart(2, '0')}:${String(wakeAt.getMinutes()).padStart(2, '0')}`
      setSnoozedUntil((prev) => ({ ...prev, [itemId]: wakeLabel }))

      if (snoozeTimersRef.current[itemId]) {
        clearTimeout(snoozeTimersRef.current[itemId])
      }
      snoozeTimersRef.current[itemId] = setTimeout(() => {
        setSnoozedUntil((prev) => {
          const copy = { ...prev }
          delete copy[itemId]
          return copy
        })
        const snoozedRem: ActiveReminder = {
          ...target,
          timeLabel: wakeLabel,
        }
        setActiveReminders((prev) => [
          snoozedRem,
          ...prev.filter((r) => r.itemId !== itemId),
        ])
        void speakAlarmAnnouncement(snoozedRem)
      }, minutes * 60_000)
    },
    [activeReminders, speakAlarmAnnouncement]
  )

  const triggerVoiceAlarm = useCallback(
    async (itemId?: string) => {
      const target = itemId
        ? householdItems.find((i) => i.id === itemId)
        : householdItems.find((i) => !i.done)
      const parsed = target ? extractItemReminderTime(target) : null
      const rem: ActiveReminder = {
        itemId: target?.id ?? `test-${Date.now()}`,
        title: target?.title ?? t('မနက် ၅:၀၀ အိမ်မှုတာဝန် စတင်ရန်', 'Start household tasks at 5:00 AM'),
        timeLabel: parsed?.label ?? '05:00',
      }
      setActiveReminders((prev) => [
        rem,
        ...prev.filter((r) => r.itemId !== rem.itemId),
      ])
      await speakAlarmAnnouncement(rem)
    },
    [householdItems, speakAlarmAnnouncement, t]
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
      activeReminders,
      nextAlarm,
      snoozedUntil,
      openAssistant,
      resetHint,
      closeAssistant,
      clearAssistantError,
      dismissReminder,
      snoozeReminder,
      togglePrivateMode,
      toggleAutoSpeak,
      clearChat,
      sendText,
      sendAudio,
      sendWithPhoto,
      playMorningBriefing,
      replaySpeech,
      undoLast,
      toggleHouseholdDone,
      toggleHouseholdDaily,
      removeHouseholdItem,
      addQuickAlarm,
      triggerVoiceAlarm,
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
      activeReminders,
      nextAlarm,
      snoozedUntil,
      openAssistant,
      resetHint,
      closeAssistant,
      clearAssistantError,
      dismissReminder,
      snoozeReminder,
      togglePrivateMode,
      toggleAutoSpeak,
      clearChat,
      sendText,
      sendAudio,
      sendWithPhoto,
      playMorningBriefing,
      replaySpeech,
      undoLast,
      toggleHouseholdDone,
      toggleHouseholdDaily,
      removeHouseholdItem,
      addQuickAlarm,
      triggerVoiceAlarm,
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
