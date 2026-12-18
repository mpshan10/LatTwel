'use client'

import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, PhoneOff, Radio } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useHer } from '@/lib/data/her-store'
import { useLanguage } from '@/lib/i18n/language-context'
import type { GeminiLiveCallClient, LiveCallState } from '@/lib/voice/live-client'

const STATUS_LABELS: Record<LiveCallState, { my: string; en: string }> = {
  connecting: { my: 'တိုက်ရိုက်အသံစနစ် ချိတ်ဆက်နေပါသည်...', en: 'Connecting live voice...' },
  listening: { my: 'နားထောင်နေပါသည် — မြန်မာလို စကားပြောနိုင်ပါပြီ', en: 'Listening — speak naturally' },
  speaking: { my: 'LatTwel လက်ထောက် ပြန်လည်ဖြေကြားနေပါသည်...', en: 'LatTwel Intelligence is speaking...' },
  muted: { my: 'မိုက်ခရိုဖုန်း ပိတ်ထားပါသည်', en: 'Microphone muted' },
  error: { my: 'ချိတ်ဆက်မှု မအောင်မြင်ပါ', en: 'Connection failed' },
  closed: { my: 'ဖုန်းခေါ်ဆိုမှု ပြီးဆုံးပါပြီ', en: 'Call ended' },
}

export function LiveCallOverlay({ onClose }: { onClose: () => void }) {
  const { language, t } = useLanguage()
  const { currentUser, householdItems } = useHer()
  const clientRef = useRef<GeminiLiveCallClient | null>(null)
  const [state, setState] = useState<LiveCallState>('connecting')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [muted, setMuted] = useState(false)

  useEffect(() => {
    let mounted = true
    async function start() {
      try {
        const mod = await import('@/lib/voice/live-client')
        if (!mounted) return
        const client = new mod.GeminiLiveCallClient((nextState, detail) => {
          if (!mounted) return
          setState(nextState)
          if (detail) setErrorMsg(detail)
        })
        clientRef.current = client
        const nextSess = currentUser?.daily_plan_json?.sessions?.[0]
        await client.connect({
          language,
          workerName: currentUser?.name,
          pendingHousehold: householdItems.filter((i) => !i.done).length,
          nextSession: nextSess
            ? `${nextSess.title} (${nextSess.timeWindow})`
            : undefined,
          workReadySkills: currentUser?.is_work_ready ? currentUser.skills : [],
        })
      } catch (err) {
        if (!mounted) return
        setState('error')
        setErrorMsg(
          err instanceof Error
            ? err.message
            : t('တိုက်ရိုက်အသံခေါ်ဆိုမှု ချိတ်ဆက်၍ မရပါ။', 'Could not connect live voice call.')
        )
      }
    }
    void start()
    return () => {
      mounted = false
      clientRef.current?.disconnect()
      clientRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    clientRef.current?.setMuted(next)
  }

  return (
    <div
      role="dialog"
      aria-label={t('တိုက်ရိုက်အသံ ဖုန်းခေါ်ဆိုမှု', 'Live voice call')}
      className="absolute inset-0 z-20 flex flex-col items-center justify-between rounded-t-2xl bg-espresso-ink p-7 text-linen-canvas shadow-modal md:rounded-2xl"
    >
      <div className="text-center space-y-2 pt-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-creamy-ivory/10 px-3 py-1 text-xs font-semibold text-honey-butter">
          <Radio className="h-3.5 w-3.5" />
          {t('LatTwel တိုက်ရိုက်အသံလက်ထောက်', 'LatTwel Live Voice')}
        </span>
        <h3 className="font-display text-xl font-bold tracking-tight">
          {t('တိုက်ရိုက်ဖုန်းခေါ် မေးမြန်းနေသည်', 'Live Voice Call Active')}
        </h3>
      </div>

      <div className="flex flex-col items-center gap-6">
        <div
          className={`flex h-28 w-28 items-center justify-center rounded-full transition-[background-color,box-shadow,color] duration-150 ${
            state === 'speaking'
              ? 'bg-honey-butter ring-2 ring-honey-butter/30 scale-105'
              : state === 'listening'
                ? 'bg-golden-ochre/80 ring-2 ring-honey-butter/20'
                : 'bg-creamy-ivory/10'
          }`}
        >
          <Mic className={`h-10 w-10 ${state === 'speaking' ? 'text-espresso-on-honey' : 'text-linen-canvas'}`} />
        </div>
        <p className="text-center text-sm leading-relaxed text-petal-cream max-w-xs">
          {errorMsg || STATUS_LABELS[state][language]}
        </p>
      </div>

      <div className="flex items-center gap-4 pb-2">
        <Button
          type="button"
          variant="outline"
          onClick={toggleMute}
          className="border-creamy-ivory/20 bg-creamy-ivory/10 text-linen-canvas hover:bg-creamy-ivory/20"
        >
          {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {muted ? t('အသံပြန်ဖွင့်မည်', 'Unmute') : t('အသံခဏပိတ်မည်', 'Mute')}
        </Button>

        <Button
          type="button"
          onClick={() => {
            clientRef.current?.disconnect()
            onClose()
          }}
          className="bg-brick-error text-white hover:bg-brick-error/90"
        >
          <PhoneOff className="h-4 w-4" />
          {t('ဖုန်းချမည်', 'End Call')}
        </Button>
      </div>
    </div>
  )
}
