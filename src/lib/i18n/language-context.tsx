'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type Language = 'my' | 'en'

const STORAGE_KEY = 'lattwel_language'
const LEGACY_STORAGE_KEY = 'lattwel_opportunity_language'

interface LanguageContextValue {
  language: Language
  setLanguage: (next: Language) => void
  toggleLanguage: () => void
  t: (my: string, en: string) => string
}

const DEFAULT_VALUE: LanguageContextValue = {
  language: 'my',
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (my) => my,
}

const LanguageContext = createContext<LanguageContextValue>(DEFAULT_VALUE)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('my')

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem(LEGACY_STORAGE_KEY)
      if (saved === 'en' || saved === 'my') {
        setLanguageState(saved)
      }
    } catch {
      // Myanmar remains the default when browser storage is unavailable.
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
      window.localStorage.setItem(LEGACY_STORAGE_KEY, next)
    } catch {
      // The current session still supports switching languages.
    }
  }, [])

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'my' ? 'en' : 'my')
  }, [language, setLanguage])

  const t = useCallback(
    (my: string, en: string) => (language === 'my' ? my : en),
    [language]
  )

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage, t }),
    [language, setLanguage, toggleLanguage, t]
  )

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  )
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext)
}

export function LocalizedText({ my, en }: { my: string; en: string }) {
  return useLanguage().t(my, en)
}

export function LoadingText() {
  return <p role="status"><LocalizedText my="ဖွင့်နေပါသည်…" en="Loading…" /></p>
}
