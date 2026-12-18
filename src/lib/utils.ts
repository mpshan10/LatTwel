import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatMmk(amount: number, lang: 'my' | 'en' = 'my'): string {
  const formatted = new Intl.NumberFormat('en-US').format(Math.round(amount))
  return lang === 'en' ? `${formatted} MMK` : `${formatted} ကျပ်`
}

export function formatDate(value: string, language: 'my' | 'en' = 'en'): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(language === 'my' ? 'my-MM' : 'en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}
