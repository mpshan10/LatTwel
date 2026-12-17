const rateBuckets = new Map<string, number[]>()

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim()
  if (!key || key.includes('your-gemini-api-key')) return null
  return key
}

export function isGeminiConfigured(): boolean {
  return getGeminiApiKey() !== null
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash'
}

export function getGeminiTtsModel(): string {
  return process.env.GEMINI_TTS_MODEL?.trim() || 'gemini-3.8-flash-lite-tts'
}

export function getGeminiLiveModel(): string {
  return process.env.GEMINI_LIVE_MODEL?.trim() || 'gemini-3.8-live'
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

export function normalizeAudioMime(rawMime: string): string {
  return rawMime.split(';')[0].trim().toLowerCase()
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
    // EBML header: 1A 45 DF A3
    return (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    )
  }
  if (mime === 'audio/ogg') {
    // "OggS"
    return (
      bytes[0] === 0x4f &&
      bytes[1] === 0x67 &&
      bytes[2] === 0x67 &&
      bytes[3] === 0x53
    )
  }
  if (mime === 'audio/wav') {
    // "RIFF....WAVE"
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
    // "ftyp" at offset 4
    return (
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    )
  }
  if (mime === 'audio/mpeg') {
    // ID3 or MPEG frame sync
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
