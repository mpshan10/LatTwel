'use client'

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
  Mic,
  PanelRightClose,
  PanelRightOpen,
  PhoneCall,
  Repeat,
  RotateCcw,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Sun,
  Trash2,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import { useAssistant } from '@/components/assistant/assistant-store'
import { LiveCallOverlay } from '@/components/assistant/LiveCallOverlay'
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
        labelMy: 'လက်ရှိ ကျွန်မနဲ့ ကိုက်ညီတဲ့ အလုပ်အခွင့်အလမ်းတွေ ဘာရှိလဲ',
        labelEn: 'Which open Opportunities match me right now?',
        promptMy: 'လက်ရှိ LatTwel မှာ ကျွန်မနဲ့ ကိုက်ညီတဲ့ အလုပ်အခွင့်အလမ်းတွေ ဘာတွေရှိလဲ။ ဘယ်လိုလျှောက်ရမလဲ။',
        promptEn: 'Which open Opportunities on LatTwel match me right now and how do I apply?',
      },
      {
        labelMy: 'Work-Ready ဖြစ်အောင် ဘယ်သင်ခန်းစာတွေ ကျန်သေးလဲ',
        labelEn: 'Which Learning Modules do I still need for Work-Ready?',
        promptMy: 'အလုပ်လျှောက်နိုင်တဲ့ Work-Ready ဖြစ်ဖို့ ကျွန်မ ဘယ်သင်ခန်းစာတွေ ထပ်ပြီးမြောက်ဖို့ လိုသေးလဲ။',
        promptEn: 'Which Learning Modules do I still need to complete to become Work-Ready?',
      },
      {
        labelMy: 'လက်ရှိတာဝန်ပေးထားတဲ့ အလုပ်ကို ဘယ်လိုတင်ပြပြီး ငွေထုတ်ရမလဲ',
        labelEn: 'How do I submit assigned work and get paid?',
        promptMy: 'တာဝန်ပေးထားတဲ့ အလုပ်ပြီးသွားရင် ဓာတ်ပုံဘယ်လိုတင်ပြပြီး MMK လုပ်ခ ဘယ်လိုရယူရမလဲ။',
        promptEn: 'Once I finish an assigned Opportunity, how do I upload my Work Submission and get paid in MMK?',
      },
    ],
  },
}

function CitationCard({ citation }: { citation: GuidanceCitation }) {
  const { language, t } = useLanguage()
  const [overrideLang, setOverrideLang] = useState<'my' | 'en' | null>(null)
  const [expanded, setExpanded] = useState(false)
  const lang = overrideLang ?? language

  return (
    <div className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] p-4 text-xs space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <p className="font-bold text-[#5b34b4]">
            {lang === 'my' ? citation.sourceTitleMy : citation.sourceTitleEn}
          </p>
          <p className="text-[11px] text-[#625b6e]">{citation.publisher}</p>
        </div>
        <button
          type="button"
          onClick={() => setOverrideLang(lang === 'my' ? 'en' : 'my')}
          className="shrink-0 rounded-lg border border-[#e7e2ee] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#141218] cursor-pointer"
        >
          {lang === 'my' ? 'EN' : 'မြန်မာ'}
        </button>
      </div>
      <p className="leading-relaxed text-[#141218]">
        {lang === 'my' ? citation.summaryMy : citation.summaryEn}
      </p>
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="inline-flex items-center gap-1 font-semibold text-[#5b34b4] cursor-pointer"
      >
        {expanded ? t('အကျဉ်းချုပ်ရန်', 'Show less') : t('အသေးစိတ်အချက်များ ကြည့်ရန်', 'View key points')}
        {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {expanded && (
        <ul className="list-disc pl-4 space-y-1 text-[#625b6e]">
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
    busy: storeBusy,
    switchDemoRole,
    submitReviewedApplication,
  } = useHer()
  const {
    busy,
    lastError,
    privateMode,
    autoSpeak,
    liveVoiceAvailable,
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
  const [liveCallOpen, setLiveCallOpen] = useState(false)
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
      if (!liveVoiceAvailable) {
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
            <Sparkles className="h-3.5 w-3.5" />
            LatTwel Intelligence · {geminiConfigured ? t('Gemini AI + မြန်မာအသံ', 'Gemini AI + Burmese Voice') : t('အစမ်းကြည့်ရှုမှု', 'Preview Mode')}
          </Badge>
          <h1 className="text-3xl md:text-4xl font-black tracking-normal leading-[1.4] text-[#141218]">
            {t('LatTwel ကိုယ်ရေးလက်ထောက်', 'LatTwel Intelligence')}
          </h1>
          <p className="text-sm text-[#625b6e]">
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
            className={`inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              privateMode
                ? 'bg-[#5b34b4] text-white'
                : 'border border-[#e7e2ee] bg-white text-[#625b6e] hover:text-[#141218]'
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
        <div className="rounded-2xl border border-purple-200 bg-[#f2ecfc] px-5 py-3 text-xs font-semibold text-[#4a2898]">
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
              className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-amber-300 bg-amber-50 px-5 py-3.5 text-sm text-amber-950"
            >
              <span className="flex items-center gap-2 font-bold">
                <Bell className="h-4 w-4 text-amber-600" />
                ⏰ {t(`အချိန်သတိပေးချက် (${rem.timeLabel})`, `Reminder (${rem.timeLabel})`)} — {rem.title}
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
              className={`rounded-[24px] border p-4 text-left transition cursor-pointer ${
                selected
                  ? 'border-[#5b34b4] bg-[#f2ecfc]/70 shadow-xs'
                  : 'border-[#e7e2ee] bg-white hover:border-purple-200'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${
                    selected
                      ? 'bg-[#5b34b4] text-white'
                      : 'bg-[#faf9fb] text-[#5b34b4]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-sm font-black text-[#141218]">
                  {language === 'my' ? cfg.labelMy : cfg.labelEn}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#625b6e]">
                {language === 'my' ? cfg.subtitleMy : cfg.subtitleEn}
              </p>
            </button>
          )
        })}
      </div>

      {/* Main Split Workspace: Chat + Collapsible Context Sidebar */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left: Full Conversation + Voice-First Composer */}
        <div className="relative flex w-full flex-1 flex-col rounded-[32px] border border-[#e7e2ee] bg-white shadow-xs min-h-[540px] max-h-[72vh]">
          {liveCallOpen && (
            <LiveCallOverlay onClose={() => setLiveCallOpen(false)} />
          )}

          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {undoStack[0] && (
              <div className="sticky top-0 z-10 flex items-center justify-between gap-3 rounded-2xl border border-purple-200 bg-[#f2ecfc] px-4 py-2.5 text-xs font-semibold text-[#4a2898]">
                <span className="truncate">{undoStack[0].label}</span>
                <button
                  type="button"
                  onClick={() => void undoLast(undoStack[0].id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1 text-xs font-bold text-[#5b34b4] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t('ပြန်ဖျက်မည်', 'Undo')}
                </button>
              </div>
            )}

            {messages.length === 0 ? (
              <div className="space-y-5 py-4">
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#5b34b4]">
                    {language === 'my' ? modeCfg.labelMy : modeCfg.labelEn}
                  </p>
                  <h2 className="text-xl font-black text-[#141218]">
                    {t(
                      `မင်္ဂလာပါ ${currentUser.name} ရှင် — ဘာများကူညီပေးရမလဲ။`,
                      `Hello ${currentUser.name} — how can I help today?`
                    )}
                  </h2>
                  <p className="text-xs text-[#625b6e]">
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
                      className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] px-4 py-3 text-left text-xs font-semibold text-[#141218] transition hover:border-[#5b34b4] hover:bg-white cursor-pointer"
                    >
                      {language === 'my' ? chip.labelMy : chip.labelEn}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const resp = msg.response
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
                      <div className="max-w-[80%] rounded-2xl bg-[#141218] px-4 py-3 text-sm leading-relaxed text-white space-y-2">
                        {msg.imagePreviewUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={msg.imagePreviewUrl}
                            alt="တင်ထားသော လက်မှုဓာတ်ပုံ"
                            className="h-40 w-full max-w-xs rounded-xl object-cover border border-white/20"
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
                                ? 'border-rose-300 bg-rose-50 text-rose-950'
                                : 'border-amber-300 bg-amber-50 text-amber-950'
                            }`}
                          >
                            <p className="font-black flex items-center gap-1.5">
                              {alert.type === 'crisis' ? (
                                <ShieldAlert className="h-4 w-4 text-rose-600" />
                              ) : (
                                <AlertTriangle className="h-4 w-4 text-amber-600" />
                              )}
                              {language === 'my' ? alert.titleMy : alert.titleEn}
                            </p>
                            <p className="leading-relaxed">{language === 'my' ? alert.bodyMy : alert.bodyEn}</p>
                            {alert.helplines && (
                              <ul className="list-disc pl-4 font-semibold space-y-0.5">
                                {alert.helplines.map((h) => (
                                  <li key={h}>{h}</li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}

                        <div className="rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] px-5 py-4 text-sm leading-[1.85] text-[#141218] space-y-2.5">
                          <p className="whitespace-pre-line">{msg.text}</p>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#e7e2ee]">
                            <span className="text-[11px] font-semibold text-[#8c8498]">
                              {resp?.source === 'gemini' ? 'Gemini AI' : t('အခြေခံစနစ်', 'System')}
                            </span>
                            <button
                              type="button"
                              onClick={() => void replaySpeech(msg.text)}
                              className="inline-flex items-center gap-1 rounded-xl bg-white border border-[#e7e2ee] px-2.5 py-1 text-xs font-semibold text-[#5b34b4] hover:bg-[#f2ecfc] cursor-pointer"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              {t('နားထောင်ရန်', 'Listen')}
                            </button>
                          </div>
                        </div>

                        {msg.mutationLabels && msg.mutationLabels.length > 0 && (
                          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedReceipts((prev) => ({
                                    ...prev,
                                    [msg.id]: !receiptExpanded,
                                  }))
                                }
                                className="inline-flex items-center gap-1.5 font-bold text-emerald-900 cursor-pointer"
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
                                  className="inline-flex items-center gap-1 rounded-xl bg-white px-2.5 py-1 font-bold text-[#5b34b4] cursor-pointer"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  {t('ပြန်ဖျက်မည်', 'Undo')}
                                </button>
                              )}
                            </div>
                            {receiptExpanded && (
                              <ul className="list-disc pl-4 text-emerald-900 space-y-0.5">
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
                                className="rounded-2xl border border-purple-200 bg-[#f2ecfc] p-4 text-xs space-y-2.5"
                              >
                                <p className="font-bold text-[#4a2898]">
                                  {t('လျှောက်ထားရန် အတည်ပြုပါ', 'Confirm Application')} — {action.title}
                                </p>
                                <p className="text-[#625b6e]">{action.reason}</p>
                                <div className="flex flex-wrap items-center gap-2">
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
                                {t('သင်ခန်းစာ ဖွင့်ရန်', 'Open Module')} — {action.title}
                              </Button>
                            )
                          }
                          return (
                            <Button
                              key={idx}
                              size="sm"
                              variant="outline"
                              onClick={() => router.push('/onboarding')}
                            >
                              {t('အချိန်ဇယား ပြင်ဆင်ရန်', 'Update Schedule')}
                            </Button>
                          )
                        })}

                        {resp?.citations.map((cit) => (
                          <CitationCard key={cit.id} citation={cit} />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
            )}

            {busy && (
              <p className="text-xs font-semibold text-[#5b34b4]">
                {t('LatTwel လက်ထောက် စဉ်းစားနေပါသည်...', 'LatTwel Intelligence is thinking...')}
              </p>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Voice-First Composer */}
          <footer className="border-t border-[#e7e2ee] bg-[#faf9fb] p-4 rounded-b-[32px] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleAutoSpeak}
                  aria-pressed={autoSpeak}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    autoSpeak
                      ? 'bg-[#f2ecfc] text-[#4a2898]'
                      : 'bg-white text-[#625b6e] border border-[#e7e2ee]'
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
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    handsFree
                      ? 'bg-[#f2ecfc] text-[#4a2898]'
                      : 'bg-white text-[#625b6e] border border-[#e7e2ee]'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  {t('အလိုအလျောက်ရပ်', 'Auto-stop')}
                </button>

                {activeMode === 'household' && (
                  <button
                    type="button"
                    onClick={() => setMealPlannerOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      mealPlannerOpen
                        ? 'bg-[#141218] text-white'
                        : 'bg-white text-[#625b6e] border border-[#e7e2ee]'
                    }`}
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    {t('MMK ညစာစီစဉ်', 'MMK Meal Planner')}
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={!liveVoiceAvailable}
                onClick={() => setLiveCallOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  liveVoiceAvailable
                    ? 'bg-[#141218] text-white hover:bg-[#2a2533] cursor-pointer'
                    : 'bg-white/70 text-[#8c8498] border border-[#e7e2ee] cursor-not-allowed'
                }`}
              >
                <PhoneCall className="h-3.5 w-3.5" />
                {t('တိုက်ရိုက်ဖုန်းခေါ်မေးရန်', 'Live Voice Call')}
              </button>
            </div>

            {mealPlannerOpen && activeMode === 'household' && (
              <div className="rounded-2xl border border-[#e7e2ee] bg-white p-3.5 space-y-2.5 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="font-semibold text-[#625b6e]">{t('မိသားစုဦးရေ', 'Family size')}</span>
                    <select
                      value={familySize}
                      onChange={(e) => setFamilySize(e.target.value)}
                      className="w-full rounded-xl border border-[#e7e2ee] bg-[#faf9fb] px-2.5 py-1.5"
                    >
                      <option value="2">{t('၂ ဦး', '2 people')}</option>
                      <option value="4">{t('၄ ဦး', '4 people')}</option>
                      <option value="6">{t('၆ ဦး', '6 people')}</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[#625b6e]">{t('ဘတ်ဂျက် (MMK)', 'Budget (MMK)')}</span>
                    <select
                      value={mealBudget}
                      onChange={(e) => setMealBudget(e.target.value)}
                      className="w-full rounded-xl border border-[#e7e2ee] bg-[#faf9fb] px-2.5 py-1.5"
                    >
                      <option value="3000">{t('၃,၀၀၀ MMK', '3,000 MMK')}</option>
                      <option value="5000">{t('၅,၀၀၀ MMK', '5,000 MMK')}</option>
                      <option value="8000">{t('၈,၀၀၀ MMK', '8,000 MMK')}</option>
                      <option value="12000">{t('၁၂,၀၀၀ MMK', '12,000 MMK')}</option>
                    </select>
                  </label>
                  <label className="space-y-1 col-span-2 sm:col-span-1">
                    <span className="font-semibold text-[#625b6e]">{t('အိမ်မှာရှိပြီးသား', 'On hand')}</span>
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
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-purple-200 bg-[#f2ecfc] px-3 py-2 text-xs">
                <div className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoPreview}
                    alt={t('ရွေးချယ်ထားသော လက်မှုဓာတ်ပုံ', 'Selected craft photo')}
                    className="h-10 w-10 rounded-xl object-cover border border-white"
                  />
                  <span className="font-semibold text-[#4a2898]">
                    {t('လက်ရာဓာတ်ပုံ စစ်ဆေးရန် အသင့်ဖြစ်ပါပြီ', 'Craft photo ready for review')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedPhoto}
                  aria-label={t('ဓာတ်ပုံ ဖယ်ရှားရန်', 'Remove photo')}
                  className="text-[#4a2898] hover:text-rose-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {lastError && (
              <div className="flex items-center justify-between gap-2 text-xs text-rose-800 bg-rose-50 rounded-xl px-3 py-2">
                <span>{lastError}</span>
                <button
                  type="button"
                  onClick={clearAssistantError}
                  className="font-bold underline cursor-pointer"
                >
                  {t('ပိတ်', 'Dismiss')}
                </button>
              </div>
            )}

            {recording && (
              <p className="text-xs font-semibold text-rose-700 bg-rose-50 rounded-xl px-3 py-2">
                ● {t('အသံဖမ်းနေသည်', 'Recording')} · 0:{String(recordSeconds).padStart(2, '0')} —{' '}
                {handsFree
                  ? t('စကားပြောပြီး ခဏငြိမ်လိုက်လျှင် အလိုအလျောက် ပို့ပေးပါမည်', 'Pause briefly after speaking to send automatically')
                  : t('ပြီးလျှင် အနီရောင်ခလုတ်ကို ထပ်နှိပ်ပါ', 'Tap the red button when finished')}
              </p>
            )}

            {voiceNote && (
              <p className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2">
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
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#e7e2ee] bg-white text-[#5b34b4] hover:bg-[#f2ecfc] disabled:opacity-40 cursor-pointer"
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
                className="flex-1 bg-white"
              />
              <button
                type="submit"
                disabled={busy || (!input.trim() && !selectedPhoto)}
                aria-label={t('ပေးပို့ရန်', 'Send')}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#e7e2ee] bg-white text-[#141218] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleMicToggle()}
                aria-label={recording ? t('အသံဖမ်းရပ်ရန်', 'Stop recording') : t('အသံဖြင့် မေးမြန်းရန်', 'Speak')}
                className={`inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white shadow-md transition cursor-pointer ${
                  recording
                    ? 'bg-rose-600 ring-4 ring-rose-300 animate-pulse'
                    : 'bg-[#5b34b4] hover:bg-[#4a2898]'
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
            <Card className="rounded-[32px] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[#141218]">
                  {t(`အိမ်မှုတာဝန်နှင့် သတိပေးချက် (${pendingHousehold.length})`, `Household Routine & Reminders (${pendingHousehold.length})`)}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void triggerVoiceAlarm()}
                    title={t('အသံနှိုးစက် စမ်းသပ်ရန်', 'Test voice alarm')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#f2ecfc] px-2 py-0.5 text-[11px] font-bold text-[#5b34b4] hover:bg-purple-100 cursor-pointer"
                  >
                    <Bell className="h-3 w-3" />
                    {t('နှိုးစက်စမ်းရန်', 'Test alarm')}
                  </button>
                  {notifPerm === 'default' && (
                    <button
                      type="button"
                      onClick={() => void requestNotifPermission()}
                      className="text-[11px] font-bold text-[#5b34b4] hover:underline cursor-pointer"
                    >
                      {t('Notify ဖွင့်ရန်', 'Enable alerts')}
                    </button>
                  )}
                </div>
              </div>

              {nextAlarm && (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#f2ecfc] px-3 py-2 text-[11px] font-semibold text-[#4a2898]">
                  <span className="truncate">
                    ⏰ {t('နောက်နှိုးစက်', 'Next alarm')} · {nextAlarm.timeLabel} — {nextAlarm.title}
                  </span>
                  <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold">
                    {nextAlarm.secondsAway < 60
                      ? t(`${nextAlarm.secondsAway} စက္ကန့်ကျန်`, `${nextAlarm.secondsAway}s left`)
                      : nextAlarm.minutesAway < 60
                        ? t(`${nextAlarm.minutesAway} မိနစ်ကျန်`, `${nextAlarm.minutesAway}m left`)
                        : t(`${Math.floor(nextAlarm.minutesAway / 60)} နာရီကျန်`, `${Math.floor(nextAlarm.minutesAway / 60)}h left`)}
                  </span>
                </div>
              )}

              {householdItems.length === 0 ? (
                <p className="text-xs leading-relaxed text-[#625b6e]">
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
                        className="flex items-start justify-between gap-2 rounded-2xl border border-[#e7e2ee] bg-[#faf9fb] px-3 py-2.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => void toggleHouseholdDone(item.id)}
                          className="flex items-start gap-2 text-left cursor-pointer flex-1"
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                              item.done
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-[#c8c0d4] bg-white'
                            }`}
                          >
                            {item.done && <Check className="h-3 w-3" />}
                          </span>
                          <span className="space-y-0.5">
                            <span
                              className={`block font-medium ${
                                item.done ? 'line-through text-[#8c8498]' : 'text-[#141218]'
                              }`}
                            >
                              {item.title}
                            </span>
                            <span className="flex flex-wrap items-center gap-1.5">
                              {(remTime || item.time_window) && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#5b34b4] font-semibold">
                                  <Clock className="h-3 w-3" />
                                  {remTime ? `⏰ ${remTime.label}` : item.time_window}
                                </span>
                              )}
                              {daily && (
                                <span className="rounded-full bg-[#f2ecfc] px-2 py-0.5 text-[10px] font-bold text-[#4a2898]">
                                  {t('နေ့စဉ်', 'Daily')}
                                </span>
                              )}
                              {snoozed && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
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
                            className={`cursor-pointer p-0.5 ${
                              daily ? 'text-[#5b34b4]' : 'text-[#8c8498] hover:text-[#5b34b4]'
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
                              className="text-[#5b34b4] hover:text-[#4a2898] cursor-pointer p-0.5"
                            >
                              <Bell className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void removeHouseholdItem(item.id)}
                            aria-label={t('ဖယ်ရှားရန်', 'Remove')}
                            className="text-[#8c8498] hover:text-rose-600 cursor-pointer p-0.5"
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
            <Card className="rounded-[32px] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[#141218]">
                  {t('နေ့စဉ်သင်ယူမှု အစီအစဉ်', 'Daily Plan')}
                </h2>
                <Link
                  href="/learn"
                  className="text-xs font-bold text-[#5b34b4] hover:underline inline-flex items-center gap-1"
                >
                  {t('သင်ခန်းစာများ', 'Modules')} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              {currentUser.daily_plan_json?.sessions?.length ? (
                <ul className="space-y-2">
                  {currentUser.daily_plan_json.sessions.slice(0, 3).map((s, idx) => (
                    <li
                      key={idx}
                      className="rounded-2xl bg-[#faf9fb] border border-[#e7e2ee] px-3 py-2 text-xs space-y-0.5"
                    >
                      <p className="font-semibold text-[#5b34b4]">
                        {t(`နေ့ ${s.day}`, `Day ${s.day}`)} · {s.timeWindow}
                      </p>
                      <p className="font-medium text-[#141218]">{s.title}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#625b6e]">
                  {t(
                    `သင့်အားလပ်ချိန် (${currentUser.daily_minutes} မိနစ်/နေ့) ပေါ်မူတည်၍ အစီအစဉ်ဆွဲပေးနိုင်ပါသည်။`,
                    `We can build a Daily Plan around your ${currentUser.daily_minutes} min/day schedule.`
                  )}
                </p>
              )}
            </Card>

            {/* Goal-to-Earnings Motivator */}
            {goalOpp && goalBridge && (
              <Card className="rounded-[32px] p-5 space-y-2.5 bg-[#f2ecfc]/50 border-purple-200">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#5b34b4]">
                    {t('ဝင်ငွေပန်းတိုင်', 'Earnings Goal')}
                  </span>
                  <span className="text-sm font-black text-[#141218]">
                    {formatMmk(goalOpp.pay_amount_mmk, language)}
                  </span>
                </div>
                <p className="text-xs font-bold text-[#141218] line-clamp-1">
                  {goalOpp.title}
                </p>
                <p className="text-[11px] leading-relaxed text-[#625b6e]">
                  {goalBridge.missingModules.length === 0
                    ? t('ယနေ့ လျှောက်ထားနိုင်ပါပြီ — အိမ်မှနေ၍ ဝင်ငွေရှာဖွေနိုင်ပါသည်။', 'Ready to apply today — earn from home.')
                    : t(
                        `တစ်နေ့ ${currentUser.daily_minutes} မိနစ် လေ့လာပါက ${goalBridge.estimatedDays} ရက်အတွင်း လျှောက်နိုင်ပါမည်။`,
                        `Learn ${currentUser.daily_minutes} min/day to qualify in ~${goalBridge.estimatedDays} days.`
                      )}
                </p>
                <Link
                  href={`/opportunities/${goalOpp.id}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#5b34b4] hover:underline"
                >
                  {t('အလုပ်အသေးစိတ်ကြည့်ရန်', 'View Opportunity')} <ArrowRight className="h-3 w-3" />
                </Link>
              </Card>
            )}

            {/* Opportunities Snapshot */}
            <Card className="rounded-[32px] p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[#141218]">
                  {t('အလုပ်အခွင့်အလမ်း အခြေအနေ', 'Opportunities Snapshot')}
                </h2>
                <Link
                  href="/opportunities"
                  className="text-xs font-bold text-[#5b34b4] hover:underline inline-flex items-center gap-1"
                >
                  {t('ကြည့်ရန်', 'Browse')} <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <p className="text-xs text-[#625b6e] leading-relaxed">
                {t(
                  `ဖွင့်ထားသောအလုပ် ${openOpps.length} ခု · ယခုလျှောက်နိုင်သည် ${eligibleCount} ခု`,
                  `${openOpps.length} open Opportunities · ${eligibleCount} eligible now`
                )}
              </p>
            </Card>
          </aside>
        )}
      </div>
    </div>
  )
}
