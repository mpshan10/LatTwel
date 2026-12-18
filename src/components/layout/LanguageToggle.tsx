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
        'inline-flex shrink-0 flex-nowrap items-center gap-0.5 whitespace-nowrap rounded-full border border-nude-hairline bg-linen-canvas p-1',
        className
      )}
    >
      <Globe
        className="ml-1.5 mr-1 h-3.5 w-3.5 shrink-0 text-warm-umber"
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
              'shrink-0 cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-honey-butter',
              active
                ? 'bg-honey-butter text-espresso-on-honey'
                : 'text-warm-umber hover:text-espresso-ink'
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
