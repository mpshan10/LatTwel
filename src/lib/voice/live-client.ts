'use client'

export type LiveCallState =
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'muted'
  | 'error'
  | 'closed'

const WORKLET_SOURCE = `
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = [];
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    for (let i = 0; i < channel.length; i++) {
      const s = Math.max(-1, Math.min(1, channel[i]));
      this.buffer.push(s < 0 ? s * 0x8000 : s * 0x7fff);
    }
    if (this.buffer.length >= 1600) {
      const chunk = new Int16Array(this.buffer.splice(0, 1600));
      this.port.postMessage(chunk.buffer, [chunk.buffer]);
    }
    return true;
  }
}
registerProcessor('pcm-capture-processor', PcmCaptureProcessor);
`

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function base64ToInt16(base64: string): Int16Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Int16Array(bytes.buffer)
}

export interface LiveCallContextPayload {
  language?: 'my' | 'en'
  workerName?: string
  pendingHousehold?: number
  nextSession?: string
  workReadySkills?: string[]
}

export class GeminiLiveCallClient {
  private ws: WebSocket | null = null
  private micCtx: AudioContext | null = null
  private playCtx: AudioContext | null = null
  private micStream: MediaStream | null = null
  private workletNode: AudioWorkletNode | null = null
  private workletUrl: string | null = null
  private activeSources = new Set<AudioBufferSourceNode>()
  private nextPlayTime = 0
  private muted = false
  private setupReady = false
  private onState: (state: LiveCallState, detail?: string) => void

  constructor(onState: (state: LiveCallState, detail?: string) => void) {
    this.onState = onState
  }

  setMuted(muted: boolean) {
    this.muted = muted
    this.onState(muted ? 'muted' : 'listening')
  }

  async connect(context?: LiveCallContextPayload): Promise<void> {
    this.onState('connecting')
    this.setupReady = false
    const tokenRes = await fetch('/api/ai/live-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(context ?? {}),
    })
    const tokenJson = await tokenRes.json()
    if (!tokenRes.ok || !tokenJson?.token || !tokenJson?.wsUrl) {
      throw new Error(tokenJson?.error || 'Live Voice Call unavailable.')
    }

    const micStream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, sampleRate: 16000 },
    })
    this.micStream = micStream

    const micCtx = new AudioContext({ sampleRate: 16000 })
    const playCtx = new AudioContext({ sampleRate: 24000 })
    this.micCtx = micCtx
    this.playCtx = playCtx

    const blob = new Blob([WORKLET_SOURCE], { type: 'application/javascript' })
    this.workletUrl = URL.createObjectURL(blob)
    await micCtx.audioWorklet.addModule(this.workletUrl)

    const source = micCtx.createMediaStreamSource(micStream)
    const workletNode = new AudioWorkletNode(micCtx, 'pcm-capture-processor')
    this.workletNode = workletNode

    const ws = new WebSocket(
      `${tokenJson.wsUrl}?access_token=${encodeURIComponent(tokenJson.token)}`
    )
    this.ws = ws

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          setup: {
            model: tokenJson.model,
            generationConfig: {
              responseModalities: ['AUDIO'],
            },
          },
        })
      )
    }

    workletNode.port.onmessage = (event) => {
      if (this.muted || !this.setupReady || ws.readyState !== WebSocket.OPEN) return
      const b64 = arrayBufferToBase64(event.data as ArrayBuffer)
      ws.send(
        JSON.stringify({
          realtimeInput: {
            mediaChunks: [{ mimeType: 'audio/pcm;rate=16000', data: b64 }],
          },
        })
      )
    }

    source.connect(workletNode)

    ws.onmessage = async (event) => {
      try {
        const raw =
          typeof event.data === 'string'
            ? event.data
            : await (event.data as Blob).text()
        const msg = JSON.parse(raw)
        if (msg?.setupComplete !== undefined) {
          this.setupReady = true
          this.onState(this.muted ? 'muted' : 'listening')
        }
        if (msg?.serverContent?.interrupted) {
          this.stopPlaybackNow()
          this.onState(this.muted ? 'muted' : 'listening')
          return
        }
        const parts = msg?.serverContent?.modelTurn?.parts ?? []
        for (const part of parts) {
          const inline = part?.inlineData
          if (inline?.data && String(inline.mimeType || '').includes('audio')) {
            this.schedulePcm24k(inline.data as string)
          }
        }
        if (msg?.serverContent?.turnComplete) {
          this.onState(this.muted ? 'muted' : 'listening')
        }
      } catch {
        // Ignore malformed frame
      }
    }

    ws.onerror = () => {
      this.onState('error', 'ချိတ်ဆက်မှု ပြတ်တောက်သွားပါသည်။')
    }

    ws.onclose = () => {
      this.onState('closed')
    }
  }

  private schedulePcm24k(base64: string) {
    if (!this.playCtx) return
    const int16 = base64ToInt16(base64)
    const float32 = new Float32Array(int16.length)
    for (let i = 0; i < int16.length; i += 1) {
      float32[i] = int16[i] / 32768
    }
    const audioBuffer = this.playCtx.createBuffer(1, float32.length, 24000)
    audioBuffer.copyToChannel(float32, 0)

    const src = this.playCtx.createBufferSource()
    src.buffer = audioBuffer
    src.connect(this.playCtx.destination)

    const now = this.playCtx.currentTime
    this.nextPlayTime = Math.max(now, this.nextPlayTime)
    src.start(this.nextPlayTime)
    this.nextPlayTime += audioBuffer.duration

    this.activeSources.add(src)
    this.onState('speaking')
    src.onended = () => {
      this.activeSources.delete(src)
      if (this.activeSources.size === 0) {
        this.onState(this.muted ? 'muted' : 'listening')
      }
    }
  }

  private stopPlaybackNow() {
    for (const src of this.activeSources) {
      try {
        src.stop()
      } catch {
        // Already stopped
      }
    }
    this.activeSources.clear()
    if (this.playCtx) {
      this.nextPlayTime = this.playCtx.currentTime
    }
  }

  disconnect() {
    this.stopPlaybackNow()
    try {
      this.ws?.close()
    } catch {
      // ignore
    }
    this.ws = null
    this.workletNode?.disconnect()
    this.workletNode = null
    this.micStream?.getTracks().forEach((t) => t.stop())
    this.micStream = null
    void this.micCtx?.close()
    void this.playCtx?.close()
    this.micCtx = null
    this.playCtx = null
    if (this.workletUrl) {
      URL.revokeObjectURL(this.workletUrl)
      this.workletUrl = null
    }
    this.onState('closed')
  }
}
