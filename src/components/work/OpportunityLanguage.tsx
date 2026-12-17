'use client'

import { useLanguage } from '@/lib/i18n/language-context'

export function useOpportunityLanguage() {
  const { language, setLanguage, toggleLanguage, t } = useLanguage()
  return { language, setLanguage, toggleLanguage, t, switchLanguage: null }
}
