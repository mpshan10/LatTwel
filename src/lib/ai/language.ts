export type AiLanguage = 'my' | 'en'

export function explicitRequestedLanguage(text: string): AiLanguage | null {
  const normalized = text.trim()
  if (!normalized) return null
  if (/မြန်မာ(?:လို|ဘာသာ(?:ဖြင့်)?|ဘာသာစကား)?|အင်္ဂလိပ်(?:လို)?မဟုတ်|(?:answer|reply|respond|explain|speak|use).{0,30}(?:in )?(?:burmese|myanmar)|\bin\s+(?:burmese|myanmar)(?:\s+language)?/i.test(normalized)) {
    return 'my'
  }
  if (/အင်္ဂလိပ်လို|(?:answer|reply|respond|explain|speak|use).{0,30}\benglish\b|\bin\s+english(?:\s+language)?\b|\benglish\s+please\b/i.test(normalized)) {
    return 'en'
  }
  return null
}

export function resolveAiLanguage(input: {
  text?: string
  selectedLanguage?: AiLanguage
  savedLanguage?: AiLanguage
  defaultLanguage?: AiLanguage
}): AiLanguage {
  return explicitRequestedLanguage(input.text ?? '') ??
    input.selectedLanguage ??
    input.savedLanguage ??
    input.defaultLanguage ??
    'my'
}

export function aiLanguageInstruction(language: AiLanguage): string {
  if (language === 'en') {
    return 'Respond in natural English. If the user mixes Burmese, answer in English unless they explicitly requested Burmese.'
  }
  return 'Respond in natural, respectful, conversational Burmese (Myanmar Unicode). Use simple Burmese sentence structures, preserve familiar technical terms such as HTML, CSS, JavaScript, AI, Digital Marketing, and UI/UX, and do not switch to English because database records or tool results are in English.'
}

export function replyMatchesLanguage(reply: string, language: AiLanguage): boolean {
  const text = reply.trim()
  if (!text) return false
  const myanmarChars = (text.match(/[\u1000-\u109F]/g) ?? []).length
  const latinChars = (text.match(/[A-Za-z]/g) ?? []).length
  if (myanmarChars === 0 && latinChars === 0) return true
  if (language === 'my') {
    if (myanmarChars === 0) return latinChars < 30
    return myanmarChars >= latinChars * 0.25
  }
  return latinChars >= myanmarChars || myanmarChars === 0
}
