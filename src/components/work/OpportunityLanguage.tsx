'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { ProductLanguage } from '@/lib/domain/products'

const key = 'lattwel_opportunity_language'

export function useOpportunityLanguage() {
  const [language, setLanguage] = useState<ProductLanguage>('my')
  useEffect(() => {
    try {
      if (localStorage.getItem(key) === 'en') setLanguage('en')
    } catch {
      // Myanmar remains the default when browser storage is unavailable.
    }
  }, [])

  const t = (my: string, en: string) => (language === 'my' ? my : en)
  const switchLanguage = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      lang={t('en', 'my')}
      onClick={() => {
        const next = language === 'my' ? 'en' : 'my'
        setLanguage(next)
        try {
          localStorage.setItem(key, next)
        } catch {
          // The current page still supports switching languages.
        }
      }}
    >
      {t('English', 'မြန်မာ')}
    </Button>
  )
  return { language, t, switchLanguage }
}
