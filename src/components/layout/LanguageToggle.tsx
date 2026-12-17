'use client'

import { Globe } from 'lucide-react'
import { useLanguage, type Language } from '@/lib/i18n/language-context'
import { cn } from '@/lib/utils'

const OPTIONS: Array<{ code: Language; label: string }> = [
  { code: 'my', label: 'မြန်မာ' },
  { code: 'en', label: 'EN' },
]

export function LanguageToggle({ className }: { className?: string }) {
  const { language, setLanguage, t } = useLanguage()

  return (
    <div
      role="group"
      aria-label={t('ဘာသာစကား ရွေးချယ်ရန်', 'Language selector')}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-xl border border-[#e7e2ee] bg-[#faf9fb] p-1',
        className
      )}
    >
      <Globe
        className="ml-1.5 mr-1 h-3.5 w-3.5 shrink-0 text-[#625b6e]"
        aria-hidden="true"
      />
      {OPTIONS.map((option) => {
        const active = language === option.code
        return (
          <button
            key={option.code}
            type="button"
            lang={option.code}
            aria-pressed={active}
            onClick={() => setLanguage(option.code)}
            className={cn(
              'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
              active
                ? 'bg-[#5b34b4] text-white'
                : 'text-[#625b6e] hover:text-[#141218]'
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
