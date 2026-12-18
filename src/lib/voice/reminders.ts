'use client'

import type { HouseholdItem } from '@/types/domain'
import {
  isDueWithinWindow,
  normalizeDigits,
  parseClockTime,
  parseRelativeSeconds,
  type ParsedClockTime,
} from '@/lib/ai/time-parser'

export {
  isDueWithinWindow,
  normalizeDigits,
  parseClockTime,
  parseRelativeSeconds,
  type ParsedClockTime,
}

export function extractItemReminderTime(item: HouseholdItem): ParsedClockTime | null {
  return parseClockTime(item.time_window) ?? parseClockTime(item.title)
}

export function isRecurringDaily(item: HouseholdItem): boolean {
  return item.notes.includes('[daily]') || /နေ့စဉ်|daily/i.test(item.notes)
}

export function toggleDailyTag(notes: string): string {
  if (notes.includes('[daily]')) {
    return notes.replace(/\[daily\]/g, '').trim()
  }
  return notes.trim() ? `[daily] ${notes.trim()}` : '[daily]'
}

export function playReminderChime(): void {
  if (typeof window === 'undefined') return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return

    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + duration)
    }

    playTone(587.33, now, 0.22)
    playTone(880.0, now + 0.2, 0.35)

    setTimeout(() => {
      void ctx.close()
    }, 800)
  } catch {
    // Ignore autoplay restriction
  }
}
