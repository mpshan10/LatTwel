export type ResponseLanguage = 'my' | 'en'

export type DetectedInputKind =
  | 'my_unicode'
  | 'mixed_my'
  | 'myanglish'
  | 'english'
  | 'ambiguous'

export interface LanguageDetectionResult {
  inputKind: DetectedInputKind
  responseLang: ResponseLanguage
  myanglishScore: number
  englishScore: number
}

export interface LanguageDetectionOptions {
  history?: Array<{ role: 'user' | 'assistant'; text: string }>
  preferredLanguage?: ResponseLanguage
}

const MYANMAR_UNICODE_RE = /[\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]/
const MYANMAR_UNICODE_GLOBAL_RE = /[\u1000-\u109F\uAA60-\uAA7F\uA9E0-\uA9FF]/g
const LATIN_WORD_RE = /[a-zA-Z]{2,}/

/**
 * Tier A: Unambiguous Myanglish (romanized Burmese) tokens that do NOT overlap
 * with standard English words.
 */
const MYANGLISH_STRONG_TOKENS = new Set([
  // Greetings, politeness, particles, sentence-final markers
  'mingalaba', 'mingalarbar', 'mingalarpar', 'mingalabar',
  'kyayzu', 'kyaezu', 'kyezu', 'kyay',
  'hotekae', 'hotekhae', 'hotepar', 'mahote', 'hote', 'hoke',
  'shinn', 'shin', 'bya', 'byar', 'kwa', 'noor', 'naw', 'pr',
  'tl', 'tr', 'buu', 'larr', 'lae', 'lel', 'loh', 'ml', 'mal', 'mae',
  'pyi', 'pbi', 'pyee', 'ohn', 'twe', 'twy', 'tway', 'mhar', 'hma',
  'nhint', 'nk', 'neh', 'phoh', 'pho', 'poh', 'khu',
  'tae', 'tal', 'deh', 'khae', 'khe', 'khin', 'khine', 'phyit', 'phit',
  'naing', 'thwar', 'thwa', 'hlwai', 'lwai', 'htote', 'htae', 'htar', 'htarr',
  'pyaw', 'kyaung', 'atwat', 'twat', 'htat', 'thint', 'myar', 'ngal', 'kyee', 'kyi',
  // Question words & pronouns
  'bhar', 'bhal', 'bhalo', 'balo', 'bhallo', 'barmha', 'balmha',
  'kyama', 'kya', 'ngar', 'nga', 'nin', 'thu', 'ko',
  // Time & daily life
  'nyarsar', 'nyasar', 'nyar', 'manet', 'manetphyan', 'nyanay', 'naylae',
  'naryi', 'nayi', 'minit', 'sakkan', 'sakkant', 'achain', 'di',
  // Household, food, family, health
  'chet', 'hinn', 'zay', 'zaywal', 'eain', 'eainhmu', 'kalay', 'khalay',
  'phyar', 'pinpan', 'kaung', 'shway', 'shwae', 'nyi', 'hnoe', 'thatipay', 'thati',
  'eik', 'thauk', 'sauk', 'saut', 'htine', 'yaung', 'wal', 'wai',
  // Learning, crafts, work, money, safety
  'alote', 'ahlote', 'thinkhansar', 'thangkhansar', 'thingan',
  'zarhtoe', 'zahtoe', 'panhtoe', 'pannhtoe', 'lethmu', 'lathmu', 'htoe',
  'lotekha', 'ngway', 'ngwe', 'kyat', 'kyats', 'sapaw', 'taung', 'lein',
  'baykin', 'akhwintayay', 'upaday', 'lyauk', 'shauk', 'sharr', 'shar',
  'loke', 'lote', 'asinpyay', 'asintpyay', 'pyay', 'pyan', 'datpone', 'letyar',
  'yaik', 'hnet', 'hnaunt', 'shet', 'chauk', 'antaray', 'kyauk', 'tayar', 'swae',
  'kwar', 'mway', 'shay',
])

/**
 * Tier B: Multi-word Myanglish bigrams & colloquial code-switched patterns.
 * Safely catches short syllables ("d nae", "ok par", "pay par", "ma shi", "ba lo")
 * without false-triggering on standard English sentences.
 */
const MYANGLISH_PHRASE_PATTERNS: RegExp[] = [
  /\b(?:d|di)\s+(?:nae|nay)\b/i,
  /\bnay\s+(?:kaung|ma\s+kaung)\b/i,
  /\bma\s+(?:kaung|hote|shi|ya|ar|arr|pyay|lone|chone|loke|thwar|lar|chin|tat|naing)\b/i,
  /\b(?:pay|loke|lote|shar|sharr|sit|shway|shwae|nyi|hta|htae|hnoe|pyaw|shin|yat|yu)\s+(?:par|pr|ohn|mal|ml|tl|tr|buu|lar|larr|lae|naw|pyi|pbi|pyee)\b/i,
  /\b(?:ok|okay|hi|hello|hey|thanks|thank\s+you|sorry|yes|no|bye|good)\s+(?:par|pr|naw|shin|shinn|bya|byar)\b/i,
  /\b(?:shi|ya|lo|lote|loke|sa|thwar|lar|kaung|phit|phyit|taung|pin|pan|pyay)\s+(?:tl|tr|buu|lar|larr|lae|lel|mal|ml|par|pr|chin|nay|pyi|pbi|tae|tal|deh)\b/i,
  /\b(?:ba|bhar|be|bal|bhal)\s+(?:lo|loh|loke|lote|shi|twy|tway|twe|chet|phit|phyit|ya)\b/i,
  /\bya\s+(?:mal|ml|ma\s+lae|ma\s+lar|tl|buu|par)\b/i,
  /\b(?:nyar|nya)\s+sar\b/i,
  /\bnay\s+lae(?:\s+sar)?\b/i,
  /\bma\s+net(?:\s+phyan)?\b/i,
  /\bnya\s+nay\b/i,
  /\bnar\s+yi\b/i,
  /\bzay\s+(?:wal|wai)\b/i,
  /\beain\s+hmu\b/i,
  /\ba\s+(?:lote|chain|twat|khwint|kyan|mway|khun)\b/i,
  /\bsa\s+paw(?:\s+ngway)?\b/i,
  /\bkyo\s+tin\s+ngway\b/i,
  /\bngway\s+a\s+yin\s+(?:lwai|hlwai)\b/i,
  /\b(?:kpay|kbzpay|wave|wavepay|otp|pin)\s+(?:pin|otp|code)?\s*(?:taung|po|lwai|hlwai)\b/i,
  /\b(?:alarm|reminder|timer)\s+(?:hta|htae|hnoe|pay|loke)\b/i,
  /\b(?:module|lesson|schedule|plan|dinner|lunch|job|work|photo)\s+(?:ko|ka|mhar|hma|nae|shway|shwae|nyi|chet|shar|sharr|sit|loke)\b/i,
  /\b(?:pyan\s+nyi|thati\s+pay|hote\s+kae|hote\s+par|hote\s+lar|kyay\s+zu|kyae\s+zu|a\s+sin\s+pyay|bay\s+kin|dat\s+pone|let\s+yar|zar\s+htoe|pan\s+htoe|let\s+hmu|lat\s+hmu|lote\s+kha|alote\s+shote)\b/i,
  /\b(?:yaik\s+hnet|hnaunt\s+shet|chane\s+chauk|ma\s+lone\s+chone|tayar\s+swae|tayar\s+yone|kwar\s+shin|shay\s+nay)\b/i,
]

/**
 * Tier C: Standard English words to counter-score against accidental short overlaps.
 */
const ENGLISH_COMMON_TOKENS = new Set([
  'the', 'be', 'to', 'of', 'and', 'in', 'that', 'have', 'has', 'had', 'for',
  'not', 'on', 'with', 'he', 'as', 'you', 'do', 'does', 'did', 'at', 'this',
  'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she', 'or', 'an',
  'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what', 'so', 'up',
  'out', 'if', 'about', 'who', 'get', 'got', 'which', 'go', 'me', 'when',
  'make', 'can', 'could', 'should', 'like', 'time', 'just', 'him', 'know',
  'take', 'into', 'your', 'good', 'some', 'them', 'see', 'other', 'than',
  'then', 'now', 'look', 'only', 'come', 'its', 'over', 'think', 'also',
  'back', 'after', 'use', 'two', 'how', 'our', 'work', 'first', 'well',
  'way', 'even', 'new', 'want', 'because', 'any', 'these', 'give', 'day',
  'most', 'us', 'is', 'are', 'am', 'was', 'were', 'been', 'being',
  'hello', 'hi', 'hey', 'morning', 'afternoon', 'evening', 'night', 'please',
  'thanks', 'thank', 'sorry', 'yes', 'no', 'ok', 'okay', 'help', 'need',
  'today', 'tomorrow', 'daily', 'every', 'plan', 'dinner', 'lunch', 'breakfast',
  'meal', 'cook', 'food', 'grocery', 'groceries', 'market', 'shopping', 'list',
  'budget', 'remind', 'reminder', 'alarm', 'timer', 'minutes', 'minute',
  'seconds', 'second', 'hours', 'hour', 'schedule', 'reschedule', 'lesson',
  'module', 'modules', 'learn', 'learning', 'study', 'practice', 'sample',
  'opportunity', 'opportunities', 'job', 'jobs', 'match', 'matching', 'apply',
  'application', 'eligible', 'ready', 'deadline', 'payment', 'payout', 'pay',
  'vendor', 'worker', 'rights', 'safety', 'safe', 'scam', 'deposit', 'upfront',
  'fee', 'check', 'photo', 'craft', 'crochet', 'embroidery', 'tatting',
  'felting', 'bouquet', 'flower', 'sick', 'fever', 'busy', 'tired', 'child',
  'kid', 'family', 'chore', 'chores', 'clean', 'laundry', 'household', 'routine',
  'explain', 'find', 'show', 'tell', 'move', 'add', 'remove', 'delete',
  'change', 'update', 'question', 'advice', 'legal', 'tax', 'visa', 'law',
  'bar', 'par', 'pin', 'let', 'pan', 'lot', 'may', 'where', 'why', 'unsafe',
  'harassment', 'threatening', 'domestic', 'violence', 'emergency', 'helpline',
])

export function containsMyanmarScript(text: string): boolean {
  return MYANMAR_UNICODE_RE.test(text)
}

export function countMyanmarCodepoints(text: string): number {
  const matches = text.match(MYANMAR_UNICODE_GLOBAL_RE)
  return matches ? matches.length : 0
}

function tokenizeLatin(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z]+/)
    .filter(Boolean)
}

function classifyTextDirect(text: string): LanguageDetectionResult {
  const trimmed = text.trim()
  if (!trimmed) {
    return {
      inputKind: 'ambiguous',
      responseLang: 'my',
      myanglishScore: 0,
      englishScore: 0,
    }
  }

  const hasMy = containsMyanmarScript(trimmed)
  const hasLatin = LATIN_WORD_RE.test(trimmed)

  // 1. Any Myanmar Unicode script => Myanmar response (supports Myanmar + English loanwords)
  if (hasMy) {
    return {
      inputKind: hasLatin ? 'mixed_my' : 'my_unicode',
      responseLang: 'my',
      myanglishScore: 10,
      englishScore: 0,
    }
  }

  const tokens = tokenizeLatin(trimmed)
  if (tokens.length === 0) {
    return {
      inputKind: 'ambiguous',
      responseLang: 'my',
      myanglishScore: 0,
      englishScore: 0,
    }
  }

  let myanglishScore = 0
  let englishScore = 0

  for (const token of tokens) {
    if (MYANGLISH_STRONG_TOKENS.has(token)) {
      myanglishScore += 3
    } else if (ENGLISH_COMMON_TOKENS.has(token)) {
      englishScore += 1.5
    }
  }

  let phraseHits = 0
  for (const pattern of MYANGLISH_PHRASE_PATTERNS) {
    if (pattern.test(trimmed)) {
      phraseHits += 1
      myanglishScore += 4
    }
  }

  // Strong Myanglish decision:
  // - Any phrase pattern hit (unambiguous Burmese grammatical construction), OR
  // - Strong Myanglish tokens outweigh English tokens (or >= 2 strong Myanglish tokens even in code-switched text)
  const strongTokenCount = tokens.filter((t) => MYANGLISH_STRONG_TOKENS.has(t)).length
  const isMyanglish =
    phraseHits >= 1 ||
    (myanglishScore >= 3 && myanglishScore >= englishScore) ||
    strongTokenCount >= 2

  if (isMyanglish) {
    return {
      inputKind: 'myanglish',
      responseLang: 'my',
      myanglishScore,
      englishScore,
    }
  }

  // Only brand/unit/neutral tokens like "MMK", "am", "pm", "5s", "kbzpay"?
  const neutralOnlyTokens = new Set(['mmk', 'ks', 'am', 'pm', 's', 'm', 'h', 'hr', 'hrs', 'sec', 'min'])
  const hasMeaningfulWord = tokens.some((t) => !neutralOnlyTokens.has(t))
  if (!hasMeaningfulWord) {
    return {
      inputKind: 'ambiguous',
      responseLang: 'my',
      myanglishScore,
      englishScore,
    }
  }

  return {
    inputKind: 'english',
    responseLang: 'en',
    myanglishScore,
    englishScore,
  }
}

/**
 * Classifies user input into target response language ('my' or 'en'):
 * - English text -> 'en'
 * - Myanmar Unicode -> 'my'
 * - Myanglish (romanized Burmese) -> 'my'
 * - Mixed Myanmar + English loanwords -> 'my'
 * - Ambiguous/scriptless ("5:00", "3000", empty) -> inherits from recent user history or preferredLanguage
 */
export function detectResponseLanguage(
  text: string,
  options: LanguageDetectionOptions = {}
): LanguageDetectionResult {
  const direct = classifyTextDirect(text)
  if (direct.inputKind !== 'ambiguous') {
    return direct
  }

  // Inherit from most recent non-ambiguous user turn in history
  if (options.history && options.history.length > 0) {
    for (let i = options.history.length - 1; i >= 0; i -= 1) {
      const turn = options.history[i]
      if (turn.role !== 'user') continue
      const prev = classifyTextDirect(turn.text)
      if (prev.inputKind !== 'ambiguous') {
        return {
          ...direct,
          responseLang: prev.responseLang,
        }
      }
    }
  }

  return {
    ...direct,
    responseLang: options.preferredLanguage ?? 'my',
  }
}

export interface ReplyValidationResult {
  valid: boolean
  reason?: string
}

/**
 * Verifies that an LLM-generated reply strictly obeys the required target language:
 * - For 'en': forbids leaked Myanmar Unicode script (outside whitelisted proper nouns) and Myanglish.
 * - For 'my': requires genuine Myanmar Unicode script (forbids English-only replies AND romanized Myanglish replies).
 */
export function validateReplyLanguage(
  reply: string,
  targetLang: ResponseLanguage,
  options: { allowedProperNouns?: string[] } = {}
): ReplyValidationResult {
  let cleaned = reply.trim()
  if (!cleaned) {
    return { valid: false, reason: 'Empty reply' }
  }

  // Strip whitelisted proper nouns (e.g. Worker name "သီရိ", Burmese opportunity titles) before script checks
  for (const noun of options.allowedProperNouns ?? []) {
    const cleanNoun = noun.trim()
    if (cleanNoun.length >= 2) {
      cleaned = cleaned.split(cleanNoun).join(' ')
    }
  }

  const myCount = countMyanmarCodepoints(cleaned)

  if (targetLang === 'en') {
    if (myCount > 3) {
      return {
        valid: false,
        reason: `English reply leaked ${myCount} Myanmar Unicode characters`,
      }
    }
    const detected = classifyTextDirect(cleaned)
    if (detected.inputKind === 'myanglish') {
      return {
        valid: false,
        reason: 'English reply appears to be written in Myanglish',
      }
    }
    return { valid: true }
  }

  // targetLang === 'my' -> MUST be written in Myanmar Unicode (never English prose, never Myanglish)
  const latinLetters = (cleaned.match(/[a-zA-Z]/g) ?? []).length
  if (myCount < 4) {
    return {
      valid: false,
      reason: `Myanmar reply lacks Myanmar Unicode script (only ${myCount} codepoints)`,
    }
  }

  // Guard against mostly-English reply with just 1 Burmese word tacked on
  const totalLetters = myCount + latinLetters
  if (totalLetters >= 25 && myCount / totalLetters < 0.25) {
    return {
      valid: false,
      reason: `Myanmar reply has too low Myanmar Unicode ratio (${myCount}/${totalLetters})`,
    }
  }

  return { valid: true }
}
