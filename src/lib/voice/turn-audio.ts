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

  async start(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('unsupported')
    }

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
    this.recorder.start()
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
        await audio.play()
        return 'gemini-tts'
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
