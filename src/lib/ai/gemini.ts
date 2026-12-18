const rateBuckets = new Map<string, number[]>()

const DEPRECATED_MODELS = new Set(['gemini-2.5-flash'])

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key || key.includes('your-gemini-api-key')) return null
  return key
}

export function isGeminiConfigured(): boolean {
  return getGeminiApiKey() !== null
}

export function getGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim()
  if (configured && !DEPRECATED_MODELS.has(configured)) return configured
  return 'gemini-3-flash-preview'
}

export function getGeminiModelCandidates(): string[] {
  const raw = [
    getGeminiModel(),
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.8-flash',
  ]
  return Array.from(new Set(raw.filter((m) => m && !DEPRECATED_MODELS.has(m))))
}

export function getGeminiTtsModel(): string {
  return process.env.GEMINI_TTS_MODEL?.trim() || 'gemini-3.1-flash-tts-preview'
}

export function getGeminiTtsModelCandidates(): string[] {
  const raw = [
    getGeminiTtsModel(),
    'gemini-3.1-flash-tts-preview',
    'gemini-2.5-flash-preview-tts',
    'gemini-3.8-flash-lite-tts',
    'gemini-3.8-flash-tts',
  ]
  return Array.from(new Set(raw.filter(Boolean)))
}

export function getGeminiLiveModel(): string {
  return process.env.GEMINI_LIVE_MODEL?.trim() || 'gemini-3.8-live'
}

export function stripMarkdownForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>~]/g, '')
    .replace(/^\s*[-•]\s+/gm, '')
    .replace(/\n{2,}/g, '။ ')
    .replace(/\n/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export async function callGeminiGenerateContentWithFallback(
  models: string[],
  body: Record<string, unknown>,
  timeoutMs = 15000
): Promise<{ ok: true; model: string; data: unknown } | { ok: false }> {
  const apiKey = getGeminiApiKey()
  if (!apiKey) return { ok: false }

  for (const model of models) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(body),
        }
      )

      if (res.ok) {
        const data = await res.json()
        return { ok: true, model, data }
      }

      // Retry next candidate on model deprecation/quota/demand spike
      if (res.status === 404 || res.status === 429 || res.status === 503) {
        continue
      }
      return { ok: false }
    } catch {
      // Timeout or transient network error -> try next candidate
      continue
    } finally {
      clearTimeout(timeout)
    }
  }

  return { ok: false }
}

/**
 * Simple sliding-window in-memory rate limiter for AI endpoints.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now()
  const cutoff = now - windowMs
  const recent = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff)
  if (recent.length >= maxRequests) {
    rateBuckets.set(key, recent)
    return false
  }
  recent.push(now)
  rateBuckets.set(key, recent)
  return true
}

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
])

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

export function normalizeAudioMime(rawMime: string): string {
  return rawMime.split(';')[0].trim().toLowerCase()
}

export function validateImageMagicBytes(
  bytes: Uint8Array,
  rawMimeType: string
): boolean {
  const mime = normalizeAudioMime(rawMimeType)
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime) || bytes.byteLength < 12) {
    return false
  }
  if (mime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  }
  if (mime === 'image/png') {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    )
  }
  if (mime === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    )
  }
  return false
}

/**
 * Magic-byte verification for uploaded audio clips.
 */
export function validateAudioMagicBytes(
  bytes: Uint8Array,
  rawMimeType: string
): boolean {
  const mime = normalizeAudioMime(rawMimeType)
  if (!ALLOWED_AUDIO_MIME_TYPES.has(mime) || bytes.byteLength < 12) {
    return false
  }
  if (mime === 'audio/webm') {
    return (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    )
  }
  if (mime === 'audio/ogg') {
    return (
      bytes[0] === 0x4f &&
      bytes[1] === 0x67 &&
      bytes[2] === 0x67 &&
      bytes[3] === 0x53
    )
  }
  if (mime === 'audio/wav') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x41 &&
      bytes[10] === 0x56 &&
      bytes[11] === 0x45
    )
  }
  if (mime === 'audio/mp4') {
    return (
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    )
  }
  if (mime === 'audio/mpeg') {
    const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33
    const isSync = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0
    return isId3 || isSync
  }
  return false
}

/**
 * Prepends a 44-byte RIFF WAV header to raw 24kHz 16-bit mono PCM bytes.
 */
export function pcm24kToWavBuffer(
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8
  const blockAlign = (channels * bitsPerSample) / 8
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcmBytes.byteLength, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(channels, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(byteRate, 28)
  header.writeUInt16LE(blockAlign, 32)
  header.writeUInt16LE(bitsPerSample, 34)
  header.write('data', 36)
  header.writeUInt32LE(pcmBytes.byteLength, 40)
  return Buffer.concat([header, Buffer.from(pcmBytes)])
}
