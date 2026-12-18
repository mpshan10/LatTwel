'use client'

import type { Route } from 'next'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  CalendarClock,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  HeartHandshake,
  Mic,
  PanelRightClose,
  PanelRightOpen,
  Repeat,
  RotateCcw,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  MessageSquareText,
  Square,
  Sun,
  Trash2,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { useAssistant } from '@/components/assistant/assistant-store'
import { buildReadinessBridge, evaluateOpportunityMatch } from '@/lib/domain/matching'
import { extractItemReminderTime, isRecurringDaily } from '@/lib/voice/reminders'
import { formatMmk } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import type { GuidanceCitation } from '@/types/assistant'
import type { VoiceRecorderController } from '@/lib/voice/turn-audio'

type AssistantModeKey = 'household' | 'rights' | 'software'

const MODE_CONFIG: Record<
  AssistantModeKey,
  {
    labelMy: string
    labelEn: string
    subtitleMy: string
    subtitleEn: string
    focusTopic: 'household' | 'rights' | 'matching'
    icon: typeof CalendarClock
    starters: Array<{ labelMy: string; labelEn: string; promptMy: string; promptEn: string }>
  }
> = {
  household: {
    labelMy: '၁။ အိမ်မှုနှင့် အချိန်ဇယား',
    labelEn: '1. Household & Schedule',
    subtitleMy: 'အိမ်မှုတာဝန် · ညစာ/ဈေးဝယ် · သတိပေးချက်နှင့် အားလပ်ချိန်ရှာဖွေခြင်း',
    subtitleEn: 'Household Routine · Meals/Groceries · Reminders & free time slots',
    focusTopic: 'household',
    icon: CalendarClock,
    starters: [
      {
        labelMy: 'ညနေ ၂:၄၀ မှာ အိမ်မှုကိစ္စလုပ်ဖို့ သတိပေးပြီး အားလပ်ချိန်ရှာပေးပါ',
        labelEn: 'Set a 2:40 PM chore reminder and find a free learning slot',
        promptMy: '2:40 PM မှာ အိမ်မှုသန့်ရှင်းရေးလုပ်ဖို့ သတိပေးစာရင်းထဲထည့်ပြီး ကျွန်မအတွက် သင်ယူချိန် အားလပ်ချိန်ရှာပေးပါ။',
        promptEn: 'Add a 2:40 PM chore reminder to my Household Routine and find a free learning slot for me.',
      },
      {
        labelMy: 'ဒီနေ့ အလုပ်တွေများနေလို့ ညစာနဲ့ ဈေးဝယ်စာရင်း စီစဉ်ပေးပါ',
        labelEn: 'Plan an easy dinner & grocery list for a busy day',
        promptMy: 'ဒီနေ့ အိမ်မှုကိစ္စတွေများနေလို့ မြန်မြန်ချက်နိုင်တဲ့ ညစာနဲ့ ဈေးဝယ်စာရင်း စီစဉ်ပြီး နေ့စဉ်အစီအစဉ်ကို ညှိပေးပါ။',
        promptEn: 'Today is busy — plan an easy dinner and grocery list and adjust my Daily Plan.',
      },
      {
        labelMy: 'ကလေးနေမကောင်းလို့ ဒီနေ့သင်ခန်းစာ မနက်ဖြန်ရွှေ့ပေးပါ',
        labelEn: 'Child is sick today — move today’s lesson to tomorrow',
        promptMy: 'ဒီနေ့ ကလေးနေမကောင်းလို့ သင်ခန်းစာကို မနက်ဖြန်အားလပ်ချိန်သို့ ရွှေ့ပေးပါ။',
        promptEn: 'My child is sick today, please move today’s Learning Module to tomorrow’s free slot.',
      },
    ],
  },
  rights: {
    labelMy: '၂။ အခွင့်အရေးနှင့် ဘေးကင်းရေး RAG',
    labelEn: '2. Rights & Safety Guidance',
    subtitleMy: 'အလုပ်သမားအခွင့်အရေး · မျှတသောလုပ်ခ · OTP/Scam ကာကွယ်ရေး',
    subtitleEn: 'Worker rights · Fair payouts · OTP/Scam protection',
    focusTopic: 'rights',
    icon: Scale,
    starters: [
      {
        labelMy: 'အလုပ်အတွက် OTP နဲ့ ကြိုတင်စပေါ်ငွေ တောင်းရင် ဘေးကင်းလား',
        labelEn: 'Is it safe if someone asks for an OTP or upfront deposit?',
        promptMy: 'အလုပ်ရဖို့ KBZPay PIN၊ OTP နဲ့ ကြိုတင်စပေါ်ငွေ တောင်းရင် ဘေးကင်းပါသလား။',
        promptEn: 'Is it safe if a job asks for my KBZPay PIN, OTP, or an upfront deposit?',
      },
      {
        labelMy: 'အိမ်တွင်းလက်မှုအလုပ်သမား လုပ်ခနှင့် နောက်ဆုံးရက် အခွင့်အရေး',
        labelEn: 'Home-based craft Worker rights on payouts & deadlines',
        promptMy: 'LatTwel ပေါ်မှာ လုပ်ခပေးချေမှုနဲ့ နောက်ဆုံးရက်ဆိုင်ရာ အလုပ်သမားအခွင့်အရေးတွေကို ရှင်းပြပေးပါ။',
        promptEn: 'Explain Worker rights on payouts and deadlines on LatTwel.',
      },
      {
        labelMy: 'ကိုယ်ရေးဘေးကင်းရေးနှင့် အရေးပေါ် အကူအညီလိုင်းများ',
        labelEn: 'Personal safety & emergency helplines',
        promptMy: 'နှောင့်ယှက်ခြိမ်းခြောက်မှု ကြုံရရင် ဘယ်လိုကာကွယ်ပြီး ဘယ်အကူအညီလိုင်းတွေကို ဆက်သွယ်ရမလဲ။',
        promptEn: 'How can I stay safe and which helplines should I contact if facing harassment?',
      },
    ],
  },
  software: {
    labelMy: '၃။ LatTwel အလုပ်နှင့် လမ်းညွှန်',
    labelEn: '3. LatTwel Work & Guide',
    subtitleMy: 'ဖွင့်ထားသောအလုပ်များ · Work-Ready ဖြစ်နည်း · လျှောက်ထားနည်း',
    subtitleEn: 'Open Opportunities · Becoming Work-Ready · How to apply',
    focusTopic: 'matching',
    icon: Briefcase,
    starters: [
      {
        labelMy: 'ဝင်ငွေရဖို့ ဘယ်ကျွမ်းကျင်မှုတွေ သင်ယူနိုင်ပြီး ဘယ်အလုပ်တွေ ရှိလဲ',
        labelEn: 'Which skills can I learn & which Opportunities match?',
        promptMy: 'LatTwel မှာ ဝင်ငွေရဖို့ ဘယ်ကျွမ်းကျင်မှုတွေ သင်ယူနိုင်လဲ။ ဘယ်အလုပ်တွေနဲ့ ကိုက်ညီလဲ။',
        promptEn: 'Which skills can I learn on LatTwel to earn income, and which Opportunities match me?',
      },
      {
        labelMy: 'Crochet အတွက် Learning Partner အဖြစ် လေ့ကျင့်ပေးပါ',
        labelEn: 'Coach me as my Crochet Learning Partner',
        promptMy: 'ဇာထိုးပညာ (Crochet) အတွက် ကျွန်မရဲ့ Learning Partner အဖြစ် နောက်တစ်ဆင့် သင်ခန်းစာကို လေ့ကျင့်သင်ပြပေးပါ။',
        promptEn: 'Be my Learning Partner for crochet and coach me step by step on my next module.',
      },
      {
        labelMy: 'ကလေးနှင့် မိသားစုအတွက် စကားပြောအကြံဉာဏ်ယူနိုင်မယ့် Community ရှာပေးပါ',
        labelEn: 'Find a Community & someone to talk to about family & kids',
        promptMy: 'ကလေးတွေနဲ့ အဆင်ပြေပြီး ပျော်ရွှင်တဲ့မိသားစုဖြစ်အောင် တခြားအိမ်ရှင်မတွေနဲ့ စကားပြောပြီး အကြံဉာဏ်ယူချင်ပါတယ်။ ဘယ်သူနဲ့ပြောနိုင်ပြီး ဘယ် Community ဝင်ရမလဲ။',
        promptEn: 'I want advice on dealing with my children and building a happy family from other homemakers. Which Community should I join and who can I talk to?',
      },
    ],
  },
}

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
    <div className="rounded-2xl border border-nude-hairline bg-linen-canvas p-4 text-xs space-y-2">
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
          className="shrink-0 cursor-pointer rounded-full border border-nude-hairline bg-creamy-ivory px-2.5 py-1 text-xs font-semibold text-espresso-ink transition-colors duration-150 hover:bg-oatmeal-fill focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter"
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

export default function AssistantPage() {
  const router = useRouter()
  const { language, t } = useLanguage()
  const {
    mode,
    currentUser,
    householdItems,
    modules,
    progress,
    opportunities,
    applications,
    busy: storeBusy,
    switchDemoRole,
    submitReviewedApplication,
  } = useHer()
  const {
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
    triggerVoiceAlarm,
  } = useAssistant()

  const [activeMode, setActiveMode] = useState<AssistantModeKey>('household')
  const [contextOpen, setContextOpen] = useState(true)
  const [input, setInput] = useState('')
  const [recording, setRecording] = useState(false)
  const [handsFree, setHandsFree] = useState(true)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [voiceNote, setVoiceNote] = useState<string | null>(null)
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [mealPlannerOpen, setMealPlannerOpen] = useState(false)
  const [familySize, setFamilySize] = useState('4')
  const [mealBudget, setMealBudget] = useState('5000')
  const [fridgeItems, setFridgeItems] = useState('')
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
    return window.Notification.permission
  })
  const [expandedReceipts, setExpandedReceipts] = useState<Record<string, boolean>>({})
  const [knowledgeDocs, setKnowledgeDocs] = useState<GuidanceCitation[]>([])

  useEffect(() => {
    let cancelled = false
    fetch('/api/ai/knowledge')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { docs?: GuidanceCitation[] } | null) => {
        if (!cancelled && Array.isArray(data?.docs)) {
          setKnowledgeDocs(data.docs)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const recorderRef = useRef<VoiceRecorderController | null>(null)
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!recording) {
      setRecordSeconds(0)
      return
    }
    const interval = setInterval(() => setRecordSeconds((s) => s + 1), 1000)
    return () => clearInterval(interval)
  }, [recording])

  useEffect(() => {
    if (!activeHint) return
    if (activeHint.focusTopic === 'rights') {
      setActiveMode('rights')
    } else if (activeHint.focusTopic === 'matching') {
      setActiveMode('software')
    } else if (activeHint.focusTopic) {
      setActiveMode('household')
    }
    if (activeHint.presetPrompt) {
      setInput(activeHint.presetPrompt)
    }
  }, [activeHint])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, busy])

  if (!currentUser || currentUser.role !== 'worker') {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-5 animate-fade-up">
        <Badge>{t('LatTwel လက်ထောက် (AI Assistant)', 'LatTwel Intelligence')}</Badge>
        <CardTitle>{t('AI လက်ထောက်ကို အသုံးပြုရန် လုပ်သားအကောင့်သို့ ဝင်ရောက်ပါ', 'Sign in as a Worker to use LatTwel Intelligence')}</CardTitle>
        <CardDescription>
          {t(
            'အိမ်မှုတာဝန်နှင့် သတိပေးချက်များ၊ အခွင့်အရေးနှင့် ဘေးကင်းရေး RAG၊ နှင့် LatTwel အလုပ်အခွင့်အလမ်း လမ်းညွှန်တို့ကို တစ်နေရာတည်းတွင် မြန်မာအသံဖြင့် မေးမြန်းနိုင်ပါသည်။',
            'Coordinate Household Routines, get source-backed Verified Guidance, and discover matching Opportunities in one place.'
          )}
        </CardDescription>
        <div className="pt-2">
          <Button
            variant="accent"
            disabled={storeBusy}
            onClick={() => {
              if (mode === 'supabase-live') {
                router.push('/sign-in?role=worker')
              } else {
                void switchDemoRole('worker')
              }
            }}
          >
            {t('လုပ်သားအဖြစ် ဝင်ရောက်ရန်', 'Enter as Worker')}
          </Button>
        </div>
      </Card>
    )
  }

  const modeCfg = MODE_CONFIG[activeMode]
  const currentHint = {
    page: 'other' as const,
    focusTopic: modeCfg.focusTopic,
  }

  const clearSelectedPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview)
    setSelectedPhoto(null)
    setPhotoPreview(null)
  }

  const handlePhotoPick = (file: File | null) => {
    if (!file) return
    if (photoPreview) URL.revokeObjectURL(photoPreview)
    setSelectedPhoto(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (selectedPhoto) {
      const file = selectedPhoto
      const text = input
      setInput('')
      setVoiceNote(null)
      clearSelectedPhoto()
      await sendWithPhoto(file, text, currentHint)
      return
    }
    if (!input.trim()) return
    const text = input
    setInput('')
    setVoiceNote(null)
    await sendText(text, currentHint)
  }

  const handlePlanBudgetMeal = async () => {
    if (busy) return
    const ingredientsNote = fridgeItems.trim()
      ? ` အိမ်မှာရှိတာတွေက ${fridgeItems.trim()} ပါ။`
      : ''
    const prompt = `မိသားစု ${familySize} ဦးအတွက် ${Number(mealBudget).toLocaleString()} MMK ဘတ်ဂျက်အတွင်း ချက်ရလွယ်ကူတဲ့ ညစာဟင်းလျာနဲ့ ဈေးဝယ်စာရင်း ဆွဲပေးပါ။${ingredientsNote}`
    setMealPlannerOpen(false)
    await sendText(prompt, currentHint)
  }

  const handleMicToggle = async () => {
    setVoiceNote(null)
    if (recording) {
      setRecording(false)
      const clip = await recorderRef.current?.stop()
      recorderRef.current = null
      if (clip) {
        await sendAudio(clip.blob, clip.mimeType, currentHint)
      }
      return
    }

    try {
      const mod = await import('@/lib/voice/turn-audio')
      if (!geminiConfigured) {
        try {
          setRecording(true)
          const transcript = await mod.startBrowserSpeechRecognition('my-MM')
          setRecording(false)
          if (transcript) {
            await sendText(transcript, currentHint)
            return
          }
        } catch (err) {
          setRecording(false)
          const code = err instanceof Error ? err.message : ''
          setVoiceNote(
            code === 'mic-denied'
              ? 'မိုက်ခရိုဖုန်း ခွင့်ပြုချက် ပိတ်ထားပါသည်။ ဘရောက်ဆာ ဆက်တင်တွင် ဖွင့်ပေးပါ—သို့မဟုတ် အောက်တွင် စာရိုက်မေးနိုင်ပါသည်။'
              : 'အစမ်းကြည့်ရှုမှုတွင် စာနှင့် အခြေခံအသံစနစ်ဖြင့် အသုံးပြုနေပါသည်။'
          )
          return
        }
      }

      const controller = new mod.VoiceRecorderController()
      recorderRef.current = controller
      await controller.start(
        handsFree
          ? {
              silenceMs: 1600,
              onAutoStop: (clip) => {
                setRecording(false)
                recorderRef.current = null
                void sendAudio(clip.blob, clip.mimeType, currentHint)
              },
            }
          : undefined
      )
      setRecording(true)
    } catch (err) {
      setRecording(false)
      const code = err instanceof Error ? err.message : ''
      setVoiceNote(
        code === 'mic-denied'
          ? 'မိုက်ခရိုဖုန်း ခွင့်ပြုချက် ပိတ်ထားပါသည်။ ဘရောက်ဆာ ဆက်တင်တွင် ဖွင့်ပေးပါ—သို့မဟုတ် အောက်တွင် စာရိုက်မေးနိုင်ပါသည်။'
          : 'ဤဘရောက်ဆာတွင် အသံဖမ်းစနစ် မပံ့ပိုးပါ။ စာရိုက်၍ မေးမြန်းနိုင်ပါသည်။'
      )
    }
  }

  const requestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    const perm = await window.Notification.requestPermission()
    setNotifPerm(perm)
  }

  const openOpps = opportunities.filter((o) => o.status === 'open')
  const eligibleCount = openOpps.filter(
    (o) => evaluateOpportunityMatch(currentUser, o).eligible
  ).length
  const goalOpp = openOpps[0] ?? null
  const goalBridge = goalOpp
    ? buildReadinessBridge(currentUser, goalOpp, modules, progress)
    : null
  const pendingHousehold = householdItems.filter((i) => !i.done)

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <Badge>
            <MessageSquareText className="h-3.5 w-3.5" />
            LatTwel Intelligence · {geminiConfigured ? t('Gemini AI + မြန်မာအသံ', 'Gemini AI + Burmese Voice') : t('အစမ်းကြည့်ရှုမှု', 'Preview Mode')}
          </Badge>
          <h1 className="font-display text-3xl font-bold tracking-tight text-espresso-ink md:text-[2.375rem] md:leading-tight">
            {t('LatTwel ကိုယ်ရေးလက်ထောက်', 'LatTwel Intelligence')}
          </h1>
          <p className="max-w-prose text-[15px] leading-relaxed text-warm-umber md:text-[17px] md:leading-[1.65]">
            {t(
              'အိမ်မှုတာဝန်နှင့် သတိပေးချက် · အခွင့်အရေး RAG · LatTwel အလုပ်လမ်းညွှန် — ၃ မျိုးလုံးကို တစ်နေရာတည်းတွင် အသံဖြင့် စီမံပါ။',
              'Household Routine & Reminders · Verified Guidance · Opportunity Matching — unified in one voice-first assistant.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="accent"
            size="sm"
            disabled={busy}
            onClick={() => void playMorningBriefing()}
          >
            <Sun className="h-3.5 w-3.5" />
            {t('မနက်ခင်း အကျဉ်းချုပ်', 'Morning Briefing')}
          </Button>

          <button
            type="button"
            onClick={togglePrivateMode}
            aria-pressed={privateMode}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter ${
              privateMode
                ? 'bg-honey-butter text-espresso-on-honey'
                : 'border border-nude-hairline bg-creamy-ivory text-warm-umber hover:text-espresso-ink'
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />
            {t('ကိုယ်ရေးလုံခြုံမှု', 'Private')}
          </button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={clearChat}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {t('စကားဝိုင်းရှင်း', 'Clear')}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setContextOpen((prev) => !prev)}
            aria-expanded={contextOpen}
          >
            {contextOpen ? (
              <>
                <PanelRightClose className="h-4 w-4" />
                {t('ဘေးဘား ကျုံ့ရန်', 'Hide panel')}
              </>
            ) : (
              <>
                <PanelRightOpen className="h-4 w-4" />
                {t('အချက်အလက်ပြရန်', 'Show panel')}
              </>
            )}
          </Button>
        </div>
      </div>

      {privateMode && (
        <div className="rounded-2xl border border-honey-butter bg-petal-cream px-5 py-3 text-xs font-semibold text-golden-ochre">
          {t(
            'ကိုယ်ရေးလုံခြုံမှု ဖွင့်ထားသည် — စကားဝိုင်းကို မသိမ်းဆည်းပါ။ ပိတ်လိုက်သည်နှင့် ဖျက်ပါမည်။',
            'Private mode active — conversation is not saved and clears when closed.'
          )}
        </div>
      )}

      {/* Active Timed Reminders Banner */}
      {activeReminders.length > 0 && (
        <div className="space-y-2">
          {activeReminders.map((rem) => (
            <div
              key={rem.itemId}
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-honey-butter bg-petal-cream px-5 py-3.5 text-sm text-espresso-on-honey"
            >
              <span className="flex items-center gap-2 font-bold">
                <Bell className="h-4 w-4 text-golden-ochre" />
                {t(`အချိန်သတိပေးချက် (${rem.timeLabel})`, `Reminder (${rem.timeLabel})`)} — {rem.title}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void triggerVoiceAlarm(rem.itemId)}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  {t('အသံပြန်ဖွင့်ရန်', 'Replay alarm')}
                </Button>
                <Button
                  size="sm"
                  variant="accent"
                  onClick={() => void toggleHouseholdDone(rem.itemId)}
                >
                  <Check className="h-3.5 w-3.5" />
                  {t('ပြီးပါပြီ', 'Done')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => snoozeReminder(rem.itemId, 15)}
                >
                  {t('၁၅ မိနစ် နောက်ဆုတ်', 'Snooze 15m')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => dismissReminder(rem.itemId)}
                >
                  {t('သိပြီ', 'Got it')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 3 Mode Tabs */}
      <div
        role="tablist"
        aria-label="LatTwel AI Modes"
        className="grid grid-cols-1 gap-3 md:grid-cols-3"
      >
        {(Object.keys(MODE_CONFIG) as AssistantModeKey[]).map((key) => {
          const cfg = MODE_CONFIG[key]
          const Icon = cfg.icon
          const selected = activeMode === key
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveMode(key)}
              className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                selected
                  ? 'border-honey-butter bg-petal-cream/70 shadow-ambient'
                  : 'border-nude-hairline bg-creamy-ivory hover:border-honey-butter'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${
                    selected
                      ? 'bg-honey-butter text-espresso-on-honey'
                      : 'bg-linen-canvas text-golden-ochre'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-sm font-bold text-espresso-ink">
                  {language === 'my' ? cfg.labelMy : cfg.labelEn}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-warm-umber">
                {language === 'my' ? cfg.subtitleMy : cfg.subtitleEn}
              </p>
            </button>
          )
        })}
      </div>

      {/* Main Split Workspace: Chat + Collapsible Context Sidebar */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left: Full Conversation + Voice-First Composer */}
        <div className="relative flex w-full flex-1 flex-col rounded-2xl border border-nude-hairline bg-creamy-ivory shadow-ambient min-h-[540px] max-h-[72vh]">
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {undoStack[0] && (
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-2xl border border-honey-butter bg-petal-cream px-4 py-2.5 text-xs font-semibold text-golden-ochre">
                <span className="truncate">{undoStack[0].label}</span>
                <button
                  type="button"
                  onClick={() => void undoLast(undoStack[0].id)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-creamy-ivory px-3 py-1 text-xs font-bold text-golden-ochre"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('ပြန်ဖျက်မည်', 'Undo')}
                </button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="space-y-5 py-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-golden-ochre">
                    {language === 'my' ? modeCfg.labelMy : modeCfg.labelEn}
                  </p>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-espresso-ink">
                    {t(
                      `မင်္ဂလာပါ ${currentUser.name} ရှင် — ဘာများကူညီပေးရမလဲ။`,
                      `Hello ${currentUser.name} — how can I help today?`
                    )}
                  </h2>
                  <p className="text-xs text-warm-umber">
                    {t(
                      'အောက်ပါ နမူနာမေးခွန်းများကို နှိပ်၍ စမ်းသပ်နိုင်သလို ညာဘက်အောက်ခြေရှိ မိုက်ခရိုဖုန်းခလုတ်ဖြင့် မြန်မာလို တိုက်ရိုက်ပြောဆိုနိုင်ပါသည်။',
                      'Tap a starter prompt below or use the microphone button at the bottom right to speak.'
                    )}
                  </p>
                </div>

                <div className="grid gap-2.5">
                  {modeCfg.starters.map((chip) => (
                    <button
                      key={chip.labelEn}
                      type="button"
                      disabled={busy}
                      onClick={() => void sendText(language === 'my' ? chip.promptMy : chip.promptEn, currentHint)}
                      className="cursor-pointer rounded-full border border-nude-hairline bg-linen-canvas px-4 py-2.5 text-left text-xs font-semibold text-espresso-ink transition-colors duration-150 hover:border-honey-butter-hover hover:bg-creamy-ivory"
                    >
                      {language === 'my' ? chip.labelMy : chip.labelEn}
                    </button>
                  ))}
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
                  msg.undoEntryId &&
                  undoStack.some((u) => u.id === msg.undoEntryId)

                return (
                  <div
                    key={msg.id}
                    className={`space-y-2.5 ${
                      msg.role === 'user' ? 'flex flex-col items-end' : ''
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <div className="max-w-[80%] rounded-2xl bg-nude-brown px-4 py-3 text-sm leading-relaxed text-white space-y-2">
                        {msg.imagePreviewUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={msg.imagePreviewUrl}
                            alt="တင်ထားသော လက်မှုဓာတ်ပုံ"
                            className="h-40 w-full max-w-xs rounded-xl border border-creamy-ivory/20 object-cover"
                          />
                        )}
                        <p>{msg.text}</p>
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-w-[92%]">
                        {resp?.safetyAlerts.map((alert, idx) => (
                          <div
                            key={idx}
                            role="alert"
                            className={`rounded-2xl border p-4 text-xs space-y-1.5 ${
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

                        <div className="rounded-2xl border border-nude-hairline bg-linen-canvas px-5 py-4 text-sm leading-[1.85] text-espresso-ink space-y-2.5">
                          <p className="whitespace-pre-line">{msg.text}</p>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-nude-hairline">
                            <span className="text-xs font-semibold text-warm-umber">
                              {resp?.source === 'gemini' ? 'Gemini AI' : t('အခြေခံစနစ်', 'System')}
                            </span>
                            <button
                              type="button"
                              onClick={() => void replaySpeech(msg.text)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-nude-hairline bg-creamy-ivory px-2.5 py-1 text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:bg-petal-cream"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              {t('နားထောင်ရန်', 'Listen')}
                            </button>
                          </div>
                        </div>

                        {msg.mutationLabels && msg.mutationLabels.length > 0 && (
                          <div className="rounded-2xl border border-honey-butter bg-petal-cream px-4 py-3 text-xs space-y-1.5">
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
                                <ShieldCheck className="h-4 w-4" />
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
                                  onClick={() => void undoLast(msg.undoEntryId)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-creamy-ivory px-2.5 py-1 font-bold text-golden-ochre"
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
                            const alreadyApplied = applications.some(
                              (a) => a.opportunity_id === action.opportunityId
                            )
                            return (
                              <div
                                key={idx}
                                className="rounded-2xl border border-honey-butter bg-petal-cream p-4 text-xs space-y-2.5"
                              >
                                <p className="font-bold text-golden-ochre">
                                  {t('လျှောက်ထားရန် အတည်ပြုပါ', 'Confirm Application')} — {action.title}
                                </p>
                                <p className="text-warm-umber">{action.reason}</p>
                                <div className="flex flex-wrap items-center gap-2">
                                  {alreadyApplied ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-petal-cream px-3 py-1.5 text-xs font-bold text-golden-ochre">
                                      <Check className="h-3.5 w-3.5" />
                                      {t('လျှောက်ထားပြီးပါပြီ', 'Already Applied')}
                                    </span>
                                  ) : (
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
                                  )}
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      router.push(`/opportunities/${action.opportunityId}`)
                                    }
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
                                onClick={() => router.push(`/learn/${action.moduleId}`)}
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
                                className="rounded-2xl border border-honey-butter bg-petal-cream p-4 text-xs space-y-2"
                              >
                                <p className="font-bold text-golden-ochre flex items-center gap-1.5">
                                  <Users className="h-4 w-4" />
                                  {turnLang === 'my' ? action.nameMy : action.nameEn}
                                </p>
                                <p className="text-warm-umber leading-relaxed">{action.reason}</p>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => router.push(`/circle/${action.slug}` as Route)}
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
                                className="rounded-2xl border border-nude-hairline bg-linen-canvas p-4 text-xs space-y-2"
                              >
                                <p className="font-bold text-espresso-ink flex items-center gap-1.5">
                                  <HeartHandshake className="h-4 w-4 text-golden-ochre" />
                                  {action.workerName} · {action.sharedTopic}
                                </p>
                                <p className="text-warm-umber leading-relaxed">{action.reason}</p>
                                <p className="rounded-xl bg-creamy-ivory px-3 py-2 text-espresso-ink italic">
                                  “{action.icebreaker}”
                                </p>
                                <Button
                                  size="sm"
                                  variant="accent"
                                  onClick={() =>
                                    router.push(
                                      `/circle?chat=${encodeURIComponent(action.workerId)}&prefill=${encodeURIComponent(action.icebreaker)}` as Route
                                    )
                                  }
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
                              onClick={() => router.push('/onboarding')}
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

          {/* Voice-First Composer */}
          <footer className="rounded-b-2xl border-t border-nude-hairline bg-linen-canvas p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleAutoSpeak}
                  aria-pressed={autoSpeak}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter ${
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

                <button
                  type="button"
                  onClick={() => setHandsFree((prev) => !prev)}
                  aria-pressed={handsFree}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter ${
                    handsFree
                      ? 'bg-petal-cream text-golden-ochre'
                      : 'bg-creamy-ivory text-warm-umber border border-nude-hairline'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  {t('အလိုအလျောက်ရပ်', 'Auto-stop')}
                </button>

                {activeMode === 'household' && (
                  <button
                    type="button"
                    onClick={() => setMealPlannerOpen((prev) => !prev)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter ${
                      mealPlannerOpen
                        ? 'bg-honey-butter text-espresso-on-honey'
                        : 'bg-creamy-ivory text-warm-umber border border-nude-hairline'
                    }`}
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    {t('MMK ညစာစီစဉ်', 'MMK Meal Planner')}
                  </button>
                )}
              </div>
            </div>

            {mealPlannerOpen && activeMode === 'household' && (
              <div className="rounded-2xl border border-nude-hairline bg-creamy-ivory p-3.5 space-y-2.5 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold text-warm-umber">{t('မိသားစုဦးရေ', 'Family size')}</span>
                    <select
                      value={familySize}
                      onChange={(e) => setFamilySize(e.target.value)}
                      className="w-full rounded-xl border border-nude-hairline bg-linen-canvas px-2.5 py-1.5"
                    >
                      <option value="2">{t('၂ ဦး', '2 people')}</option>
                      <option value="4">{t('၄ ဦး', '4 people')}</option>
                      <option value="6">{t('၆ ဦး', '6 people')}</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-warm-umber">{t('ဘတ်ဂျက် (MMK)', 'Budget (MMK)')}</span>
                    <select
                      value={mealBudget}
                      onChange={(e) => setMealBudget(e.target.value)}
                      className="w-full rounded-xl border border-nude-hairline bg-linen-canvas px-2.5 py-1.5"
                    >
                      <option value="3000">{t('၃,၀၀၀ MMK', '3,000 MMK')}</option>
                      <option value="5000">{t('၅,၀၀၀ MMK', '5,000 MMK')}</option>
                      <option value="8000">{t('၈,၀၀၀ MMK', '8,000 MMK')}</option>
                      <option value="12000">{t('၁၂,၀၀၀ MMK', '12,000 MMK')}</option>
                    </select>
                  </label>
                  <label className="space-y-1 col-span-2 sm:col-span-1">
                    <span className="font-semibold text-warm-umber">{t('အိမ်မှာရှိပြီးသား', 'On hand')}</span>
                    <Input
                      value={fridgeItems}
                      onChange={(e) => setFridgeItems(e.target.value)}
                      placeholder={t('ဥပမာ - ကြက်ဥ၊ ဂေါ်ဖီ', 'e.g. eggs, cabbage')}
                      className="h-8 text-xs"
                    />
                  </label>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="accent"
                  disabled={busy}
                  onClick={() => void handlePlanBudgetMeal()}
                >
                  {t('ဟင်းလျာနှင့် ဈေးဝယ်စာရင်း ဆွဲမည်', 'Plan meals & grocery list')}
                </Button>
              </div>
            )}

            {photoPreview && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-honey-butter bg-petal-cream px-3 py-2 text-xs">
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoPreview}
                    alt={t('ရွေးချယ်ထားသော လက်မှုဓာတ်ပုံ', 'Selected craft photo')}
                    className="h-10 w-10 rounded-lg object-cover border border-creamy-ivory"
                  />
                  <span className="font-semibold text-golden-ochre">
                    {t('လက်ရာဓာတ်ပုံ စစ်ဆေးရန် အသင့်ဖြစ်ပါပြီ', 'Craft photo ready for review')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedPhoto}
                  aria-label={t('ဓာတ်ပုံ ဖယ်ရှားရန်', 'Remove photo')}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-golden-ochre transition-colors duration-150 hover:bg-petal-cream hover:text-brick-error"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {lastError && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-brick-error/30 bg-petal-cream px-3 py-2 text-xs text-brick-error">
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
              <p className="rounded-xl border border-brick-error/30 bg-petal-cream px-3 py-2 text-xs font-semibold text-brick-error">
                {t('အသံဖမ်းနေသည်', 'Recording')} · 0:{String(recordSeconds).padStart(2, '0')} —{' '}
                {handsFree
                  ? t('စကားပြောပြီး ခဏငြိမ်လိုက်လျှင် အလိုအလျောက် ပို့ပေးပါမည်', 'Pause briefly after speaking to send automatically')
                  : t('ပြီးလျှင် အနီရောင်ခလုတ်ကို ထပ်နှိပ်ပါ', 'Tap the red button when finished')}
              </p>
            )}

            {voiceNote && (
              <p className="rounded-xl border border-honey-butter bg-petal-cream px-3 py-2 text-xs text-espresso-on-honey">
                {voiceNote}
              </p>
            )}

            <form onSubmit={handleSend} className="flex items-center gap-2">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handlePhotoPick(e.target.files?.[0] ?? null)
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => photoInputRef.current?.click()}
                title={t('လက်မှုလက်ရာ ဓာတ်ပုံစစ်ဆေးရန်', 'Check craft photo')}
                aria-label={t('လက်မှုလက်ရာ ဓာတ်ပုံရွေးရန်', 'Choose craft photo')}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-nude-hairline bg-creamy-ivory text-golden-ochre transition-colors duration-150 hover:bg-petal-cream disabled:opacity-40"
              >
                <Camera className="h-4 w-4" />
              </button>
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  selectedPhoto
                    ? t('ဓာတ်ပုံအကြောင်း မေးလိုသည်များ ရေးပါ (သို့) ပို့ပါ...', 'Ask about this photo or send...')
                    : t('မြန်မာလို သို့မဟုတ် English လို မေးမြန်းပါ...', 'Ask in Burmese or English...')
                }
                disabled={busy}
                className="flex-1 bg-creamy-ivory"
              />
              <button
                type="submit"
                disabled={busy || (!input.trim() && !selectedPhoto)}
                aria-label={t('ပေးပို့ရန်', 'Send')}
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-nude-hairline bg-creamy-ivory text-espresso-ink transition-colors duration-150 hover:bg-oatmeal-fill disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleMicToggle()}
                aria-label={recording ? t('အသံဖမ်းရပ်ရန်', 'Stop recording') : t('အသံဖြင့် မေးမြန်းရန်', 'Speak')}
                className={`inline-flex h-14 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-ambient transition-colors duration-150 ${
                  recording
                    ? 'bg-brick-error text-white ring-2 ring-brick-error/25'
                    : 'bg-honey-butter text-espresso-on-honey hover:bg-honey-butter-hover'
                }`}
              >
                {recording ? <Square className="h-5 w-5" /> : <Mic className="h-6 w-6" />}
              </button>
            </form>
          </footer>
        </div>

        {/* Right: Collapsible Live Context Panel */}
        {contextOpen && (
          <aside className="w-full lg:w-[340px] shrink-0 space-y-4">
            {/* Household Routine & Timed Reminders */}
            <Card className="rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-sans text-sm font-semibold text-espresso-ink">
                  {t(`အိမ်မှုတာဝန်နှင့် သတိပေးချက် (${pendingHousehold.length})`, `Household Routine & Reminders (${pendingHousehold.length})`)}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void triggerVoiceAlarm()}
                    title={t('အသံနှိုးစက် စမ်းသပ်ရန်', 'Test voice alarm')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-petal-cream px-2.5 py-0.5 text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:bg-honey-butter/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter"
                  >
                    <Bell className="h-3 w-3" />
                    {t('နှိုးစက်စမ်းရန်', 'Test alarm')}
                  </button>
                  {notifPerm === 'default' && (
                    <button
                      type="button"
                      onClick={() => void requestNotifPermission()}
                      className="cursor-pointer rounded-full font-sans text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:underline"
                    >
                      {t('Notify ဖွင့်ရန်', 'Enable alerts')}
                    </button>
                  )}
                </div>
              </div>

              {nextAlarm && (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-petal-cream px-3 py-2 text-xs font-semibold text-golden-ochre">
                  <span className="truncate">
                    {t('နောက်နှိုးစက်', 'Next alarm')} · {nextAlarm.timeLabel} — {nextAlarm.title}
                  </span>
                  <span className="shrink-0 rounded-full bg-creamy-ivory px-2 py-0.5 text-xs font-bold">
                    {nextAlarm.secondsAway < 60
                      ? t(`${nextAlarm.secondsAway} စက္ကန့်ကျန်`, `${nextAlarm.secondsAway}s left`)
                      : nextAlarm.minutesAway < 60
                        ? t(`${nextAlarm.minutesAway} မိနစ်ကျန်`, `${nextAlarm.minutesAway}m left`)
                        : t(`${Math.floor(nextAlarm.minutesAway / 60)} နာရီကျန်`, `${Math.floor(nextAlarm.minutesAway / 60)}h left`)}
                  </span>
                </div>
              )}

              {householdItems.length === 0 ? (
                <p className="text-xs leading-relaxed text-warm-umber">
                  {t('ဥပမာ - "2:40 မှာ အိမ်မှုလုပ်ဖို့ သတိပေးပါ" ဟု ပြောကြည့်ပါ။', 'Try saying: "Remind me to do chores at 2:40 PM."')}
                </p>
              ) : (
                <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {householdItems.map((item) => {
                    const remTime = extractItemReminderTime(item)
                    const daily = isRecurringDaily(item)
                    const snoozed = snoozedUntil[item.id]
                    return (
                      <li
                        key={item.id}
                        className="flex items-start justify-between gap-2 rounded-2xl border border-nude-hairline bg-linen-canvas px-3 py-2.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleHouseholdDone(item.id)}
                          className="flex flex-1 cursor-pointer items-start gap-2 rounded-xl text-left transition-colors duration-150"
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                              item.done
                                ? 'border-honey-butter bg-honey-butter text-espresso-on-honey'
                                : 'border-taupe-border bg-creamy-ivory'
                            }`}
                          >
                            {item.done && <Check className="h-3 w-3" />}
                          </span>
                          <span className="space-y-0.5">
                            <span
                              className={`block font-medium ${
                                item.done ? 'line-through text-warm-umber' : 'text-espresso-ink'
                              }`}
                            >
                              {item.title}
                            </span>
                            <span className="flex flex-wrap items-center gap-1.5">
                              {(remTime || item.time_window) && (
                                <span className="inline-flex items-center gap-1 text-xs text-golden-ochre font-semibold">
                                  <Clock className="h-3 w-3" />
                                  {remTime ? remTime.label : item.time_window}
                                </span>
                              )}
                              {daily && (
                                <span className="rounded-full bg-petal-cream px-2 py-0.5 text-xs font-bold text-golden-ochre">
                                  {t('နေ့စဉ်', 'Daily')}
                                </span>
                              )}
                              {snoozed && (
                                <span className="rounded-full bg-almond-beige px-2 py-0.5 text-xs font-bold text-espresso-on-honey">
                                  Snooze {snoozed}
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void toggleHouseholdDaily(item.id)}
                            title={daily ? t('နေ့စဉ်ပြန်လုပ်ခြင်း ပိတ်ရန်', 'Turn off daily repeat') : t('နေ့စဉ်ပြန်လုပ်ရန်', 'Repeat daily')}
                            aria-label={t('နေ့စဉ်ပြန်လုပ်ရန်', 'Repeat daily')}
                            className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 hover:bg-sandstone-band ${
                              daily ? 'text-golden-ochre' : 'text-warm-umber hover:text-golden-ochre'
                            }`}
                          >
                            <Repeat className="h-3.5 w-3.5" />
                          </button>
                          {remTime && !item.done && (
                            <button
                              type="button"
                              onClick={() => void triggerVoiceAlarm(item.id)}
                              title={t('ဤနှိုးစက်အသံ စမ်းနားထောင်ရန်', 'Preview this alarm')}
                              aria-label={t('နှိုးစက်အသံ စမ်းရန်', 'Preview alarm')}
                              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-golden-ochre transition-colors duration-150 hover:bg-sandstone-band"
                            >
                              <Bell className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void removeHouseholdItem(item.id)}
                            aria-label={t('ဖယ်ရှားရန်', 'Remove')}
                            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-warm-umber transition-colors duration-150 hover:bg-sandstone-band hover:text-brick-error"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            {/* Daily Plan Snapshot */}
            <Card className="rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-sans text-sm font-semibold text-espresso-ink">
                  {t('နေ့စဉ်သင်ယူမှု အစီအစဉ်', 'Daily Plan')}
                </h2>
                <Link
                  href="/learn"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full font-sans text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:underline"
                >
                  {t('သင်ခန်းစာများ', 'Modules')} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              {currentUser.daily_plan_json?.sessions?.length ? (
                <ul className="space-y-2">
                  {currentUser.daily_plan_json.sessions.slice(0, 3).map((s, idx) => (
                    <li
                      key={idx}
                      className="rounded-2xl bg-linen-canvas border border-nude-hairline px-3 py-2 text-xs space-y-0.5"
                    >
                      <p className="font-semibold text-golden-ochre">
                        {t(`နေ့ ${s.day}`, `Day ${s.day}`)} · {s.timeWindow}
                      </p>
                      <p className="font-medium text-espresso-ink">{s.title}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-warm-umber">
                  {t(
                    `သင့်အားလပ်ချိန် (${currentUser.daily_minutes} မိနစ်/နေ့) ပေါ်မူတည်၍ အစီအစဉ်ဆွဲပေးနိုင်ပါသည်။`,
                    `We can build a Daily Plan around your ${currentUser.daily_minutes} min/day schedule.`
                  )}
                </p>
              )}
            </Card>

            {/* Goal-to-Earnings Motivator */}
            {goalOpp && goalBridge && (
              <Card className="rounded-2xl p-5 space-y-2.5 bg-petal-cream/50 border-honey-butter">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-golden-ochre">
                    {t('ဝင်ငွေပန်းတိုင်', 'Earnings Goal')}
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-espresso-ink">
                    {formatMmk(goalOpp.pay_amount_mmk, language)}
                  </span>
                </div>
                <p className="font-sans text-xs font-semibold text-espresso-ink line-clamp-1">
                  {goalOpp.title}
                </p>
                <p className="text-xs leading-relaxed text-warm-umber">
                  {goalBridge.missingModules.length === 0
                    ? t('ယနေ့ လျှောက်ထားနိုင်ပါပြီ — အိမ်မှနေ၍ ဝင်ငွေရှာဖွေနိုင်ပါသည်။', 'Ready to apply today — earn from home.')
                    : t(
                        `တစ်နေ့ ${currentUser.daily_minutes} မိနစ် လေ့လာပါက ${goalBridge.estimatedDays} ရက်အတွင်း လျှောက်နိုင်ပါမည်။`,
                        `Learn ${currentUser.daily_minutes} min/day to qualify in ~${goalBridge.estimatedDays} days.`
                      )}
                </p>
                <Link
                  href={`/opportunities/${goalOpp.id}`}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full font-sans text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:underline"
                >
                  {t('အလုပ်အသေးစိတ်ကြည့်ရန်', 'View Opportunity')} <ArrowRight className="h-3 w-3" />
                </Link>
              </Card>
            )}

            {/* Mode 2: RAG Library */}
            {activeMode === 'rights' && (
              <Card className="rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-sans text-sm font-semibold text-espresso-ink">
                    {t('အတည်ပြု ကိုးကားစာတမ်းများ (RAG Library)', 'Verified Guidance (RAG Library)')}
                  </h2>
                  <span className="rounded-full bg-petal-cream px-2 py-0.5 text-xs font-bold text-golden-ochre">
                    {knowledgeDocs.length}
                  </span>
                </div>
                {knowledgeDocs.length === 0 ? (
                  <p className="text-xs text-warm-umber">
                    {t('ကိုးကားစာတမ်းများ ဖတ်ရှုနေပါသည်...', 'Loading verified guidance docs...')}
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {knowledgeDocs.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-nude-hairline bg-linen-canvas px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-sans font-semibold text-espresso-ink">
                            {language === 'en' ? doc.sourceTitleEn : doc.sourceTitleMy}
                          </p>
                          <p className="text-xs text-warm-umber truncate">
                            {doc.publisher}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void sendText(
                              t(
                                `«${doc.sourceTitleMy}» အကြောင်း အဓိကအချက်များကို ရှင်းပြပေးပါ။`,
                                `Explain the key points from "${doc.sourceTitleEn}".`
                              ),
                              currentHint
                            )
                          }
                          className="shrink-0 cursor-pointer rounded-full bg-petal-cream px-2.5 py-1 text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:bg-honey-butter/60 disabled:opacity-50"
                        >
                          {t('မေးမည်', 'Ask')}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}

            {/* Opportunities Snapshot */}
            <Card className="rounded-2xl p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-sans text-sm font-semibold text-espresso-ink">
                  {t('အလုပ်အခွင့်အလမ်း အခြေအနေ', 'Opportunities Snapshot')}
                </h2>
                <Link
                  href="/opportunities"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full font-sans text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:underline"
                >
                  {t('ကြည့်ရန်', 'Browse')} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <p className="text-xs text-warm-umber leading-relaxed">
                {t(
                  `ဖွင့်ထားသောအလုပ် ${openOpps.length} ခု · ယခုလျှောက်နိုင်သည် ${eligibleCount} ခု`,
                  `${openOpps.length} open Opportunities · ${eligibleCount} eligible now`
                )}
              </p>
              {activeMode === 'software' && openOpps.length > 0 && (
                <ul className="space-y-2 max-h-64 overflow-y-auto pr-1 pt-1">
                  {openOpps.slice(0, 6).map((opp) => {
                    const match = evaluateOpportunityMatch(currentUser, opp)
                    const applied = applications.some((a) => a.opportunity_id === opp.id)
                    return (
                      <li
                        key={opp.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-nude-hairline bg-linen-canvas px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate font-sans font-semibold text-espresso-ink">{opp.title}</p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                applied
                                  ? 'bg-petal-cream text-golden-ochre'
                                  : match.eligible
                                    ? 'bg-honey-butter/60 text-golden-ochre'
                                    : 'bg-almond-beige text-espresso-on-honey'
                              }`}
                            >
                              {applied
                                ? t('လျှောက်ပြီး', 'Applied')
                                : match.eligible
                                  ? t('လျှောက်နိုင်သည်', 'Eligible')
                                  : t('လော့ခ်ကျ', 'Locked')}
                            </span>
                            <span className="text-xs text-warm-umber">
                              {formatMmk(opp.pay_amount_mmk, language)}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void sendText(
                              t(
                                `«${opp.title}» အတွက် ကျွန်မ အချိန်ဇယားနှင့် ကိုက်ညီမှု စစ်ဆေးပေးပါ။`,
                                `Check my schedule and skill fit for "${opp.title}".`
                              ),
                              currentHint
                            )
                          }
                          className="shrink-0 cursor-pointer rounded-full bg-petal-cream px-2.5 py-1 text-xs font-semibold text-golden-ochre transition-colors duration-150 hover:bg-honey-butter/60 disabled:opacity-50"
                        >
                          {t('စစ်ဆေးမည်', 'Check fit')}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </aside>
        )}
      </div>
    </div>
  )
}
