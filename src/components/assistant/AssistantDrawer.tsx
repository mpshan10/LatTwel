'use client'

import type { Route } from 'next'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  HeartHandshake,
  Mic,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  MessageSquareText,
  Square,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { useAssistant } from './assistant-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { GuidanceCitation } from '@/types/assistant'
import type { VoiceRecorderController } from '@/lib/voice/turn-audio'

const STARTER_CHIPS = [
  {
    labelMy: 'ညစာချက်ဖို့နဲ့ ဈေးဝယ်စာရင်း စီစဉ်ပေးပါ',
    labelEn: 'Plan an easy dinner and grocery list',
    promptMy: 'ဒီနေ့ ညစာလွယ်ကူမြန်ဆန်တာ ချက်ဖို့နဲ့ ဈေးဝယ်စာရင်း စီစဉ်ပေးပါ။',
    promptEn: 'Plan a quick, easy dinner and grocery list for today.',
  },
  {
    labelMy: 'ဒီနေ့ ကလေးနေမကောင်းလို့ သင်ခန်းစာ ရွှေ့ပေးပါ',
    labelEn: 'Child is sick today — reschedule my lesson',
    promptMy: 'ဒီနေ့ ကလေးနေမကောင်းလို့ မနက်ဖြန်အားလပ်ချိန်ကို သင်ခန်းစာရွှေ့ပြီး ညှိပေးပါ။',
    promptEn: 'My child is sick today, please move today’s Learning Module to tomorrow’s free slot.',
  },
  {
    labelMy: 'OTP နဲ့ ကြိုတင်ငွေ လိမ်လည်မှု စစ်ဆေးရန်',
    labelEn: 'Check OTP & upfront deposit scam safety',
    promptMy: 'အလုပ်အတွက် OTP နဲ့ ကြိုတင်စပေါ်ငွေ တောင်းရင် ဘေးကင်းပါသလား။',
    promptEn: 'Is it safe if someone asks for an OTP or upfront deposit for a job?',
  },
]

function CitationCard({
  citation,
  defaultLang,
}: {
  citation: GuidanceCitation
  defaultLang?: 'my' | 'en'
}) {
  const { language, t } = useLanguage()
  const [overrideLang, setOverrideLang] = useState<'my' | 'en' | null>(null)
  const [expanded, setExpanded] = useState(false)
  const lang = overrideLang ?? defaultLang ?? language

  return (
    <div className="rounded-2xl border border-nude-hairline bg-linen-canvas p-3.5 text-xs space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="font-bold text-golden-ochre">
            {lang === 'my' ? citation.sourceTitleMy : citation.sourceTitleEn}
          </p>
          <p className="text-xs text-warm-umber">{citation.publisher}</p>
        </div>
        <button
          type="button"
          onClick={() => setOverrideLang(lang === 'my' ? 'en' : 'my')}
          className="shrink-0 cursor-pointer rounded-full border border-nude-hairline bg-creamy-ivory px-2.5 py-0.5 text-xs font-semibold text-espresso-ink transition-colors duration-150 hover:bg-oatmeal-fill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter"
        >
          {lang === 'my' ? 'EN' : 'မြန်မာ'}
        </button>
      </div>

      <p className="leading-relaxed text-espresso-ink">
        {lang === 'my' ? citation.summaryMy : citation.summaryEn}
      </p>

      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex cursor-pointer items-center gap-1 rounded-full font-sans text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:text-golden-ochre/80"
      >
        {expanded ? t('အကျဉ်းချုပ်ရန်', 'Show less') : t('အသေးစိတ်အချက်များ ကြည့်ရန်', 'View key points')}
        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {expanded && (
        <ul className="list-disc pl-4 space-y-1 text-warm-umber">
          {(lang === 'my' ? citation.keyPointsMy : citation.keyPointsEn).map((pt, i) => (
            <li key={i}>{pt}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AssistantDrawer() {
  const pathname = usePathname()
  const router = useRouter()
  const { language, t } = useLanguage()
  const {
    currentUser,
    householdItems,
    submitReviewedApplication,
  } = useHer()
  const {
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
    openAssistant,
    closeAssistant,
    clearAssistantError,
    dismissReminder,
    togglePrivateMode,
    toggleAutoSpeak,
    clearChat,
    sendText,
    sendAudio,
    replaySpeech,
    undoLast,
    toggleHouseholdDone,
  } = useAssistant()

  const [input, setInput] = useState('')
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [voiceNote, setVoiceNote] = useState<string | null>(null)
  const [, setHasOpenedOnce] = useState(false)
  const [expandedReceipts, setExpandedReceipts] = useState<Record<string, boolean>>({})
  const [showUndoToast, setShowUndoToast] = useState(false)

  const recorderRef = useRef<VoiceRecorderController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (isOpen) {
      setHasOpenedOnce(true)
      if (activeHint?.presetPrompt && messages.length === 0) {
        setInput(activeHint.presetPrompt)
      }
    }
  }, [isOpen, activeHint, messages.length])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, busy])

  useEffect(() => {
    if (!recording) {
      setRecordSeconds(0)
      return
    }
    const interval = setInterval(() => {
      setRecordSeconds((s) => s + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [recording])

  useEffect(() => {
    if (undoStack.length === 0) {
      setShowUndoToast(false)
      return
    }
    setShowUndoToast(true)
    const timer = setTimeout(() => setShowUndoToast(false), 8000)
    return () => clearTimeout(timer)
  }, [undoStack])

  if (!currentUser || currentUser.role !== 'worker' || pathname === '/assistant') {
    return null
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    if (!input.trim() || busy) return
    const text = input
    setInput('')
    setVoiceNote(null)
    await sendText(text)
  }

  const handleMicToggle = async () => {
    setVoiceNote(null)
    if (recording) {
      setRecording(false)
      const clip = await recorderRef.current?.stop()
      recorderRef.current = null
      if (clip) {
        await sendAudio(clip.blob, clip.mimeType)
      }
      return
    }

    try {
      const mod = await import('@/lib/voice/turn-audio')
      if (!geminiConfigured) {
        // Preview fallback: try browser speech recognition first if available
        try {
          setRecording(true)
          const transcript = await mod.startBrowserSpeechRecognition('my-MM')
          setRecording(false)
          if (transcript) {
            await sendText(transcript)
            return
          }
        } catch (err) {
          setRecording(false)
          const code = err instanceof Error ? err.message : ''
          if (code === 'mic-denied') {
            setVoiceNote(
              t(
                'မိုက်ခရိုဖုန်း ခွင့်ပြုချက် ပိတ်ထားပါသည်။ ဘရောက်ဆာ ဆက်တင်တွင် ဖွင့်ပေးပါ—သို့မဟုတ် အောက်တွင် စာရိုက်မေးနိုင်ပါသည်။',
                'Microphone permission is blocked. Enable it in your browser settings or type below.'
              )
            )
            return
          }
          setVoiceNote(
            t(
              'အစမ်းကြည့်ရှုမှုတွင် စာနှင့် အခြေခံအသံစနစ်ဖြင့် အသုံးပြုနေပါသည်။ အမြန်ခလုတ်များကိုလည်း နှိပ်မေးနိုင်ပါသည်။',
              'Local preview uses text and basic voice. You can also tap the quick starter chips.'
            )
          )
          return
        }
      }

      const controller = new mod.VoiceRecorderController()
      recorderRef.current = controller
      await controller.start()
      setRecording(true)
    } catch (err) {
      setRecording(false)
      const code = err instanceof Error ? err.message : ''
      setVoiceNote(
        code === 'mic-denied'
          ? t(
              'မိုက်ခရိုဖုန်း ခွင့်ပြုချက် ပိတ်ထားပါသည်။ ဘရောက်ဆာ ဆက်တင်တွင် ဖွင့်ပေးပါ—သို့မဟုတ် အောက်တွင် စာရိုက်မေးနိုင်ပါသည်။',
              'Microphone permission is blocked. Enable it in your browser settings or type below.'
            )
          : t(
              'ဤဘရောက်ဆာတွင် အသံဖမ်းစနစ် မပံ့ပိုးပါ။ စာရိုက်၍ မေးမြန်းနိုင်ပါသည်။',
              'Audio recording is not supported in this browser. Type your question below.'
            )
      )
    }
  }

  const pendingHousehold = householdItems.filter((i) => !i.done)

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => router.push('/assistant')}
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-honey-butter px-5 py-3.5 text-sm font-semibold text-espresso-on-honey shadow-elevated transition-colors hover:bg-honey-butter-hover cursor-pointer"
        aria-label={t('LatTwel လက်ထောက် စာမျက်နှာ ဖွင့်ရန်', 'Open LatTwel Intelligence')}
      >
        <Mic className="h-4 w-4 text-espresso-on-honey" />
        <span>{t('LatTwel လက်ထောက်', 'LatTwel Intelligence')}</span>
      </button>
    )
  }

  return (
    <div
      role="dialog"
      aria-label={t('LatTwel Intelligence လက်ထောက်', 'LatTwel Intelligence Assistant')}
      className="fixed bottom-0 right-0 z-50 flex h-[86dvh] w-full flex-col rounded-t-2xl border border-nude-hairline bg-creamy-ivory pb-[env(safe-area-inset-bottom)] [overflow-wrap:anywhere] shadow-modal md:bottom-5 md:right-5 md:h-[min(640px,calc(100dvh-2.5rem))] md:w-[400px] md:rounded-2xl md:pb-0"
    >

      {/* Zone 1: Header (Safety & Escape) */}
      <header className="flex items-center justify-between gap-2 border-b border-nude-hairline px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-petal-cream text-golden-ochre">
            <MessageSquareText className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-sans text-sm font-bold tracking-normal text-espresso-ink">
              {t('LatTwel လက်ထောက်', 'LatTwel Intelligence')}
            </h2>
            <p className="text-xs text-warm-umber">
              {t('အိမ်မှု · သင်ယူမှု · အလုပ် · ဘေးကင်းရေး', 'Household · Learning · Work · Safety')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={togglePrivateMode}
            title={t('ကိုယ်ရေးလုံခြုံမှုမုဒ်', 'Private mode')}
            aria-pressed={privateMode}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
              privateMode
                ? 'bg-honey-butter text-espresso-on-honey'
                : 'bg-sandstone-band text-warm-umber hover:text-espresso-ink'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('ကိုယ်ရေးလုံခြုံမှု', 'Private')}</span>
          </button>

          <button
            type="button"
            onClick={clearChat}
            title={t('စကားဝိုင်းရှင်းရန်', 'Clear conversation')}
            aria-label={t('စကားဝိုင်းရှင်း', 'Clear conversation')}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-sandstone-band text-warm-umber transition-colors duration-150 hover:text-brick-error"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={closeAssistant}
            aria-label={t('ပိတ်ရန်', 'Close')}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-sandstone-band text-warm-umber transition-colors duration-150 hover:text-espresso-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {privateMode && (
        <div className="bg-petal-cream px-5 py-2 text-xs font-semibold text-golden-ochre">
          {t('ကိုယ်ရေးလုံခြုံမှု ဖွင့်ထားသည် — စကားဝိုင်းကို မသိမ်းဆည်းပါ။ ပိတ်လိုက်သည်နှင့် ဖျက်ပါမည်။', 'Private mode active — messages are not saved and clear when closed.')}
        </div>
      )}

      {/* Zone 2: Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
        {activeReminders.map((rem) => (
          <div
            key={rem.itemId}
            role="status"
            className="flex items-center justify-between gap-2 rounded-2xl border border-honey-butter bg-petal-cream px-3.5 py-2.5 text-xs text-espresso-on-honey"
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <Bell className="h-3.5 w-3.5 text-golden-ochre shrink-0" />
              {rem.timeLabel} — {rem.title}
            </span>
            <button
              type="button"
              onClick={() => dismissReminder(rem.itemId)}
              className="shrink-0 cursor-pointer rounded-full font-sans text-xs font-semibold underline transition-colors duration-150"
            >
              {t('သိပြီ', 'Got it')}
            </button>
          </div>
        ))}
        {showUndoToast && undoStack[0] && (
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 rounded-2xl border border-honey-butter bg-petal-cream px-3.5 py-2 text-xs font-semibold text-golden-ochre shadow-ambient">
            <span className="truncate">{undoStack[0].label}</span>
            <button
              type="button"
              onClick={() => undoLast(undoStack[0].id)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-creamy-ivory px-2.5 py-1 text-xs font-bold text-golden-ochre"
            >
              <RotateCcw className="h-3 w-3" />
              {t('ပြန်ဖျက်မည်', 'Undo')}
            </button>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-nude-hairline bg-linen-canvas p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-espresso-ink">
                  {t(`ယနေ့ အိမ်မှုလုပ်ငန်းစဉ် (${pendingHousehold.length} ခု ကျန်ရှိ)`, `Today's Household Routine (${pendingHousehold.length} pending)`)}
                </p>
              </div>
              {householdItems.length === 0 ? (
                <p className="text-xs text-warm-umber">
                  {t('ညစာချက်ပြုတ်ရန်၊ ဈေးဝယ်စာရင်း သို့မဟုတ် အိမ်မှုတာဝန်များကို အသံဖြင့် မှတ်သားနိုင်ပါသည်။', 'Use voice or text to track meals, groceries, and chores.')}
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {householdItems.slice(0, 4).map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleHouseholdDone(item.id)}
                        className="flex w-full items-center gap-2 rounded-xl px-2 py-1 text-left text-xs hover:bg-creamy-ivory cursor-pointer"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                            item.done
                              ? 'border-honey-butter bg-honey-butter text-espresso-on-honey'
                              : 'border-taupe-border bg-creamy-ivory'
                          }`}
                        >
                          {item.done && <Check className="h-3 w-3" />}
                        </span>
                        <span className={item.done ? 'line-through text-warm-umber' : 'text-espresso-ink'}>
                          {item.title}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-warm-umber">
                {t('အမြန်မေးမြန်းရန်', 'Quick starters')}
              </p>
              <div className="flex flex-col gap-2">
                {STARTER_CHIPS.map((chip) => (
                  <button
                    key={chip.labelEn}
                    type="button"
                    disabled={busy}
                    onClick={() => sendText(language === 'my' ? chip.promptMy : chip.promptEn)}
                    className="cursor-pointer rounded-full border border-nude-hairline bg-creamy-ivory px-4 py-2 text-left text-xs font-semibold text-espresso-ink transition-colors duration-150 hover:border-honey-butter-hover hover:bg-linen-canvas"
                  >
                    {language === 'my' ? chip.labelMy : chip.labelEn}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const resp = msg.response
            const turnLang: 'my' | 'en' =
              resp?.language === 'en'
                ? 'en'
                : resp?.language === 'my'
                  ? 'my'
                  : language
            const receiptExpanded = expandedReceipts[msg.id] ?? false
            const canUndo =
              msg.undoEntryId && undoStack.some((u) => u.id === msg.undoEntryId)

            return (
              <div
                key={msg.id}
                className={`space-y-2 ${msg.role === 'user' ? 'flex flex-col items-end' : ''}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] rounded-2xl bg-nude-brown px-4 py-2.5 text-xs leading-relaxed text-white">
                    {msg.text}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {resp?.safetyAlerts.map((alert, idx) => (
                      <div
                        key={idx}
                        role="alert"
                        className={`rounded-2xl border p-3.5 text-xs space-y-1.5 ${
                          alert.type === 'crisis'
                            ? 'border-brick-error/30 bg-petal-cream text-brick-error'
                            : 'border-honey-butter bg-petal-cream text-espresso-on-honey'
                        }`}
                      >
                        <p className="font-bold flex items-center gap-1.5">
                          {alert.type === 'crisis' ? (
                            <ShieldAlert className="h-4 w-4 text-brick-error" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 text-golden-ochre" />
                          )}
                          {turnLang === 'my' ? alert.titleMy : alert.titleEn}
                        </p>
                        <p className="leading-relaxed">{turnLang === 'my' ? alert.bodyMy : alert.bodyEn}</p>
                        {alert.helplines && (
                          <ul className="list-disc pl-4 font-semibold space-y-0.5">
                            {alert.helplines.map((h) => (
                              <li key={h}>{h}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}

                    <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory px-4 py-3 text-xs leading-[1.8] text-espresso-ink space-y-2">
                      <p className="whitespace-pre-line">{msg.text}</p>
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-sandstone-band">
                        <span className="text-xs font-semibold text-warm-umber">
                          {resp?.source === 'gemini' ? 'Gemini AI' : t('အခြေခံစနစ်', 'System')}
                        </span>
                        <button
                          type="button"
                          onClick={() => void replaySpeech(msg.text)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:bg-petal-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter"
                        >
                          <Volume2 className="h-3 w-3" />
                          {t('နားထောင်ရန်', 'Listen')}
                        </button>
                      </div>
                    </div>

                    {msg.mutationLabels && msg.mutationLabels.length > 0 && (
                      <div className="rounded-2xl border border-honey-butter bg-petal-cream px-3.5 py-2.5 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedReceipts((prev) => ({
                                ...prev,
                                [msg.id]: !receiptExpanded,
                              }))
                            }
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full font-sans text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:text-golden-ochre/80"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {t(`အပြောင်းအလဲ ${msg.mutationLabels.length} ခု ပြီးပါပြီ`, `${msg.mutationLabels.length} updates applied`)}
                            {receiptExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5" />
                            )}
                          </button>

                          {canUndo && msg.undoEntryId && (
                            <button
                              type="button"
                              onClick={() => undoLast(msg.undoEntryId)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-creamy-ivory px-2.5 py-1 text-xs font-bold text-golden-ochre"
                            >
                              <RotateCcw className="h-3 w-3" />
                              {t('ပြန်ဖျက်မည်', 'Undo')}
                            </button>
                          )}
                        </div>
                        {receiptExpanded && (
                          <ul className="list-disc pl-4 text-golden-ochre space-y-0.5">
                            {msg.mutationLabels.map((l, i) => (
                              <li key={i}>{l}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    {resp?.confirmActions.map((action, idx) => {
                      if (action.type === 'confirm_apply_opportunity') {
                        return (
                          <div
                            key={idx}
                            className="rounded-2xl border border-honey-butter bg-petal-cream p-3.5 text-xs space-y-2"
                          >
                            <p className="font-bold text-golden-ochre">
                              {t('လျှောက်ထားရန် အတည်ပြုပါ', 'Confirm Application')} — {action.title}
                            </p>
                            <p className="text-warm-umber">{action.reason}</p>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="accent"
                                onClick={async () => {
                                  await submitReviewedApplication(
                                    action.opportunityId,
                                    t(
                                      'LatTwel Intelligence မှတစ်ဆင့် အချိန်ဇယားစစ်ဆေးပြီး လျှောက်ထားပါသည်။',
                                      'Reviewed schedule fit and applied via LatTwel Intelligence.'
                                    ),
                                    true
                                  )
                                }}
                              >
                                {t('အတည်ပြု လျှောက်ထားမည်', 'Confirm & Apply')}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  closeAssistant()
                                  router.push(`/opportunities/${action.opportunityId}`)
                                }}
                              >
                                {t('အသေးစိတ်ကြည့်မည်', 'View Details')}
                              </Button>
                            </div>
                          </div>
                        )
                      }
                      if (action.type === 'open_learning_module') {
                        return (
                          <Button
                            key={idx}
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              closeAssistant()
                              router.push(`/learn/${action.moduleId}`)
                            }}
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            {turnLang === 'my' ? 'သင်ခန်းစာ ဖွင့်ရန်' : 'Open Module'} — {action.title}
                          </Button>
                        )
                      }
                      if (action.type === 'open_community') {
                        return (
                          <div
                            key={idx}
                            className="rounded-2xl border border-honey-butter bg-petal-cream p-3.5 text-xs space-y-2"
                          >
                            <p className="font-bold text-golden-ochre flex items-center gap-1.5">
                              <Users className="h-3.5 w-3.5" />
                              {turnLang === 'my' ? action.nameMy : action.nameEn}
                            </p>
                            <p className="text-warm-umber leading-relaxed">{action.reason}</p>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                closeAssistant()
                                router.push(`/circle/${action.slug}` as Route)
                              }}
                            >
                              {turnLang === 'my' ? 'Community ဝင်ကြည့်ရန်' : 'Open Community'}
                            </Button>
                          </div>
                        )
                      }
                      if (action.type === 'connect_peer') {
                        return (
                          <div
                            key={idx}
                            className="rounded-2xl border border-nude-hairline bg-linen-canvas p-3.5 text-xs space-y-2"
                          >
                            <p className="font-bold text-espresso-ink flex items-center gap-1.5">
                              <HeartHandshake className="h-3.5 w-3.5 text-golden-ochre" />
                              {action.workerName} · {action.sharedTopic}
                            </p>
                            <p className="text-warm-umber leading-relaxed">{action.reason}</p>
                            <Button
                              size="sm"
                              variant="accent"
                              onClick={() => {
                                closeAssistant()
                                router.push(
                                  `/circle?chat=${encodeURIComponent(action.workerId)}&prefill=${encodeURIComponent(action.icebreaker)}` as Route
                                )
                              }}
                            >
                              {turnLang === 'my'
                                ? `${action.workerName} နှင့် စကားပြောရန်`
                                : `Chat with ${action.workerName}`}
                            </Button>
                          </div>
                        )
                      }
                      return (
                        <Button
                          key={idx}
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            closeAssistant()
                            router.push('/onboarding')
                          }}
                        >
                          {turnLang === 'my' ? 'အချိန်ဇယား ပြင်ဆင်ရန်' : 'Update Schedule'}
                        </Button>
                      )
                    })}

                    {resp?.citations.map((cit) => (
                      <CitationCard key={cit.id} citation={cit} defaultLang={turnLang} />
                    ))}
                  </div>
                )}
              </div>
            )
          })
        )}

        {busy && (
          <p className="text-xs font-semibold text-golden-ochre">
            {t('LatTwel လက်ထောက် စဉ်းစားနေပါသည်...', 'LatTwel Intelligence is thinking...')}
          </p>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Zone 3: Voice-First Composer */}
      <footer className="rounded-b-2xl border-t border-nude-hairline bg-linen-canvas px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={toggleAutoSpeak}
            aria-pressed={autoSpeak}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ${
              autoSpeak
                ? 'bg-petal-cream text-golden-ochre'
                : 'bg-creamy-ivory text-warm-umber border border-nude-hairline'
            }`}
          >
            {autoSpeak ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            {t('အသံဖြင့်ပြန်ဖြေ', 'Auto-speak')}
          </button>
        </div>

        {lastError && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-brick-error/30 bg-petal-cream px-3 py-1.5 text-xs leading-relaxed text-brick-error">
            <span>{lastError}</span>
            <button
              type="button"
              onClick={clearAssistantError}
              className="shrink-0 cursor-pointer rounded-full font-sans text-xs font-semibold underline transition-colors duration-150"
            >
              {t('ပိတ်', 'Dismiss')}
            </button>
          </div>
        )}

        {recording && (
          <p className="rounded-xl border border-brick-error/30 bg-petal-cream px-3 py-1.5 text-xs font-semibold text-brick-error">
            {t(
              `အသံဖမ်းနေသည် · 0:${String(recordSeconds).padStart(2, '0')} — ပြီးလျှင် အနီရောင်ခလုတ်ကို ထပ်နှိပ်ပါ`,
              `Recording · 0:${String(recordSeconds).padStart(2, '0')} — tap the red button to stop`
            )}
          </p>
        )}

        {voiceNote && (
          <p className="text-xs leading-relaxed text-espresso-on-honey bg-petal-cream rounded-xl px-3 py-1.5">
            {voiceNote}
          </p>
        )}

        <form onSubmit={handleSend} className="flex items-center gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('မြန်မာလို သို့မဟုတ် English လို မေးမြန်းပါ...', 'Ask in Burmese or English...')}
            disabled={busy}
            className="flex-1 bg-creamy-ivory"
          />

          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={t('ပေးပို့ရန်', 'Send')}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-nude-hairline bg-creamy-ivory text-espresso-ink transition-colors duration-150 hover:bg-oatmeal-fill disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleMicToggle}
            aria-label={recording ? t('အသံဖမ်းရပ်ရန်', 'Stop recording') : t('အသံဖြင့် မေးမြန်းရန်', 'Speak')}
            className={`inline-flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-ambient transition-colors duration-150 ${
              recording
                ? 'bg-brick-error text-white ring-2 ring-brick-error/25'
                : 'bg-honey-butter text-espresso-on-honey hover:bg-honey-butter-hover'
            }`}
          >
            {recording ? (
              <Square className="h-5 w-5" />
            ) : (
              <Mic className="h-6 w-6" />
            )}
          </button>
        </form>
      </footer>
    </div>
  )
}
