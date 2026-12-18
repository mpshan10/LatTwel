'use client'

export interface RecordedClip {
  blob: Blob
  mimeType: string
}

export class VoiceRecorderController {
  private recorder: MediaRecorder | null = null
  private stream: MediaStream | null = null
  private chunks: Blob[] = []
  private mimeType = 'audio/webm'
  private monitorCtx: AudioContext | null = null
  private silenceTimer: ReturnType<typeof setInterval> | null = null

  async start(options?: {
    onAutoStop?: (clip: RecordedClip) => void
    silenceMs?: number
  }): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('unsupported')
    }

    unlockAudioNow()

    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      throw new Error('mic-denied')
    }

    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ]
    const supported =
      typeof MediaRecorder !== 'undefined'
        ? candidates.find((c) => MediaRecorder.isTypeSupported(c))
        : undefined

    if (typeof MediaRecorder === 'undefined') {
      stream.getTracks().forEach((t) => t.stop())
      throw new Error('unsupported')
    }

    this.stream = stream
    this.chunks = []
    this.recorder = supported
      ? new MediaRecorder(stream, { mimeType: supported })
      : new MediaRecorder(stream)
    this.mimeType = this.recorder.mimeType || supported || 'audio/webm'

    this.recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data)
      }
    }
    this.recorder.start(250)

    // Hands-free adaptive silence detection (resumes AudioContext + calibrates ambient floor)
    if (options?.onAutoStop && typeof window !== 'undefined') {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext
        if (AudioCtx) {
          const monitorCtx = new AudioCtx()
          this.monitorCtx = monitorCtx
          if (monitorCtx.state === 'suspended') {
            await monitorCtx.resume()
          }
          const source = monitorCtx.createMediaStreamSource(stream)
          const analyser = monitorCtx.createAnalyser()
          analyser.fftSize = 1024
          source.connect(analyser)

          const samples = new Float32Array(analyser.fftSize)
          const silenceLimit = options.silenceMs ?? 1400
          const startedAt = Date.now()
          let calibrationSamples: number[] = []
          let noiseFloor = 0.006
          let spokenMs = 0
          let isSpeaking = false
          let lastVoiceAt = Date.now()
          let autoStopping = false

          this.silenceTimer = setInterval(() => {
            if (
              autoStopping ||
              !this.recorder ||
              this.recorder.state !== 'recording'
            ) {
              return
            }

            analyser.getFloatTimeDomainData(samples)
            let sumSq = 0
            for (let i = 0; i < samples.length; i += 1) {
              const s = samples[i]
              sumSq += s * s
            }
            const rms = Math.sqrt(sumSq / samples.length)
            const now = Date.now()

            // First ~360ms: calibrate room ambient noise floor
            if (now - startedAt < 360) {
              calibrationSamples.push(rms)
              if (calibrationSamples.length > 0) {
                const avg =
                  calibrationSamples.reduce((a, b) => a + b, 0) /
                  calibrationSamples.length
                noiseFloor = Math.min(0.03, Math.max(0.003, avg))
              }
              return
            }

            const speechThreshold = Math.max(0.012, noiseFloor * 1.9 + 0.007)
            const silenceThreshold = Math.max(0.008, noiseFloor * 1.35 + 0.004)

            if (rms >= speechThreshold || (isSpeaking && rms >= silenceThreshold)) {
              isSpeaking = true
              spokenMs += 120
              lastVoiceAt = now
            } else {
              isSpeaking = false
            }

            const shouldAutoStopAfterSpeech =
              spokenMs >= 200 &&
              now - startedAt >= 900 &&
              now - lastVoiceAt >= silenceLimit

            const timedOutQuiet = spokenMs === 0 && now - startedAt >= 4800

            if (shouldAutoStopAfterSpeech || timedOutQuiet) {
              autoStopping = true
              const cb = options.onAutoStop
              if (cb) {
                void this.stop().then((clip) => {
                  if (clip) cb(clip)
                })
              }
            }
          }, 120)
        }
      } catch {
        // Silence detection is best-effort; manual stop still works
      }
    }
  }

  async stop(): Promise<RecordedClip | null> {
    const rec = this.recorder
    if (!rec) return null

    const clip = await new Promise<RecordedClip | null>((resolve) => {
      rec.onstop = () => {
        const blob = new Blob(this.chunks, { type: this.mimeType })
        resolve(blob.size > 0 ? { blob, mimeType: this.mimeType } : null)
      }
      rec.onerror = () => resolve(null)
      if (rec.state !== 'inactive') {
        rec.stop()
      } else {
        resolve(null)
      }
    })

    this.cleanup()
    return clip
  }

  cleanup() {
    if (this.silenceTimer) {
      clearInterval(this.silenceTimer)
      this.silenceTimer = null
    }
    if (this.monitorCtx) {
      void this.monitorCtx.close()
      this.monitorCtx = null
    }
    this.stream?.getTracks().forEach((t) => t.stop())
    this.stream = null
    this.recorder = null
    this.chunks = []
  }
}

export function startBrowserSpeechRecognition(
  lang: 'my-MM' | 'en-US' = 'my-MM'
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('unsupported'))
      return
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string
        interimResults: boolean
        maxAlternatives: number
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
        onerror: (e: { error?: string }) => void
        start: () => void
      }
      webkitSpeechRecognition?: new () => {
        lang: string
        interimResults: boolean
        maxAlternatives: number
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
        onerror: (e: { error?: string }) => void
        start: () => void
      }
    }

    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition
    if (!Ctor) {
      reject(new Error('unsupported'))
      return
    }

    const recognition = new Ctor()
    recognition.lang = lang
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() || ''
      resolve(transcript)
    }
    recognition.onerror = (event) => {
      reject(new Error(event.error === 'not-allowed' ? 'mic-denied' : 'speech-error'))
    }
    recognition.start()
  })
}

let sharedAudioEl: HTMLAudioElement | null = null
let activeObjectUrl: string | null = null
let audioUnlocked = false
let unlockInstalled = false

// Minimal 1-sample silent WAV data URI for unlocking HTMLAudioElement on user gesture
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'

export function unlockAudioNow(): void {
  if (typeof window === 'undefined' || audioUnlocked) return
  audioUnlocked = true
  try {
    if (!sharedAudioEl) sharedAudioEl = new Audio()
    sharedAudioEl.src = SILENT_WAV_DATA_URI
    sharedAudioEl.volume = 0
    const p = sharedAudioEl.play()
    if (p) {
      void p
        .then(() => {
          sharedAudioEl?.pause()
          if (sharedAudioEl) sharedAudioEl.volume = 1
        })
        .catch(() => {
          audioUnlocked = false
        })
    }
  } catch {
    audioUnlocked = false
  }
}

export function installAudioUnlockListener(): void {
  if (typeof window === 'undefined' || unlockInstalled || audioUnlocked) return
  unlockInstalled = true

  const unlock = () => {
    unlockAudioNow()
    window.removeEventListener('pointerdown', unlock)
    window.removeEventListener('keydown', unlock)
  }

  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('keydown', unlock, { passive: true })
}

export function stopSpeaking(): void {
  if (sharedAudioEl) {
    sharedAudioEl.pause()
    sharedAudioEl.removeAttribute('src')
    sharedAudioEl.load()
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl)
    activeObjectUrl = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel()
  }
}

export async function speakBurmeseReply(
  text: string,
  options: { useGeminiTts: boolean }
): Promise<'gemini-tts' | 'browser-tts' | 'silent'> {
  const clean = text.trim().slice(0, 750)
  if (!clean || typeof window === 'undefined') return 'silent'

  stopSpeaking()

  if (options.useGeminiTts) {
    try {
      const res = await fetch('/api/ai/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, voiceName: 'Kore' }),
      })
      if (res.ok) {
        const blob = await res.blob()
        const url = URL.createObjectURL(blob)
        activeObjectUrl = url
        if (!sharedAudioEl) {
          sharedAudioEl = new Audio()
        }
        const audio = sharedAudioEl
        audio.volume = 1
        audio.src = url
        audio.onended = () => {
          if (activeObjectUrl === url) {
            URL.revokeObjectURL(url)
            activeObjectUrl = null
          }
        }
        audio.onerror = () => {
          if (activeObjectUrl === url) {
            URL.revokeObjectURL(url)
            activeObjectUrl = null
          }
        }
        try {
          await audio.play()
          return 'gemini-tts'
        } catch {
          // Autoplay blocked or interrupted — fall back to speechSynthesis
          if (activeObjectUrl === url) {
            URL.revokeObjectURL(url)
            activeObjectUrl = null
          }
        }
      }
    } catch {
      // Fall through to browser speechSynthesis
    }
  }

  if ('speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(clean)
    utterance.lang = /[\u1000-\u109F]/.test(clean) ? 'my-MM' : 'en-US'
    utterance.rate = 0.98
    window.speechSynthesis.speak(utterance)
    return 'browser-tts'
  }

  return 'silent'
}
