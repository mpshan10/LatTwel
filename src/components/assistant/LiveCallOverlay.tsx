'use client'

import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, PhoneOff, Radio } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useHer } from '@/lib/data/her-store'
import type { GeminiLiveCallClient, LiveCallState } from '@/lib/voice/live-client'

const STATUS_LABELS: Record<LiveCallState, string> = {
  connecting: 'တိုက်ရိုက်အသံစနစ် ချိတ်ဆက်နေပါသည်...',
  listening: 'နားထောင်နေပါသည် — မြန်မာလို စကားပြောနိုင်ပါပြီ',
  speaking: 'LatTwel လက်ထောက် ပြန်လည်ဖြေကြားနေပါသည်...',
  muted: 'မိုက်ခရိုဖုန်း ပိတ်ထားပါသည်',
  error: 'ချိတ်ဆက်မှု မအောင်မြင်ပါ',
  closed: 'ဖုန်းခေါ်ဆိုမှု ပြီးဆုံးပါပြီ',
}

export function LiveCallOverlay({ onClose }: { onClose: () => void }) {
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
            : 'တိုက်ရိုက်အသံခေါ်ဆိုမှု ချိတ်ဆက်၍ မရပါ။'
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
      aria-label="တိုက်ရိုက်အသံ ဖုန်းခေါ်ဆိုမှု"
      className="absolute inset-0 z-20 flex flex-col items-center justify-between bg-[#141218] p-7 text-white rounded-t-[32px] md:rounded-[32px]"
    >
      <div className="text-center space-y-2 pt-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-purple-200">
          <Radio className="h-3.5 w-3.5" />
          LatTwel တိုက်ရိုက်အသံလက်ထောက်
        </span>
        <h3 className="text-xl font-black tracking-normal">
          တိုက်ရိုက်ဖုန်းခေါ် မေးမြန်းနေသည်
        </h3>
      </div>

      <div className="flex flex-col items-center gap-6">
        <div
          className={`flex h-28 w-28 items-center justify-center rounded-full transition-all ${
            state === 'speaking'
              ? 'bg-[#5b34b4] ring-8 ring-purple-400/30 scale-105'
              : state === 'listening'
                ? 'bg-[#5b34b4]/80 ring-4 ring-purple-300/20 animate-pulse'
                : 'bg-white/10'
          }`}
        >
          <Mic className="h-10 w-10 text-white" />
        </div>
        <p className="text-center text-sm leading-relaxed text-purple-100 max-w-xs">
          {errorMsg || STATUS_LABELS[state]}
        </p>
      </div>

      <div className="flex items-center gap-4 pb-2">
        <Button
          type="button"
          variant="outline"
          onClick={toggleMute}
          className="border-white/20 bg-white/10 text-white hover:bg-white/20"
        >
          {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {muted ? 'အသံပြန်ဖွင့်မည်' : 'အသံခဏပိတ်မည်'}
        </Button>

        <Button
          type="button"
          onClick={() => {
            clientRef.current?.disconnect()
            onClose()
          }}
          className="bg-rose-600 text-white hover:bg-rose-700"
        >
          <PhoneOff className="h-4 w-4" />
          ဖုန်းချမည်
        </Button>
      </div>
    </div>
  )
}
