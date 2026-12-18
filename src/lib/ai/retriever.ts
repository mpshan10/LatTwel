import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import guidanceData from '../data/verified-guidance.json' with { type: 'json' }
import type {
  GuidanceCategory,
  GuidanceCitation,
  VerifiedGuidanceDoc,
} from '../../types/assistant.ts'
import {
  hasExplicitOutOfCorpusLegalTopic,
  isLegalOrRightsQuery,
} from './safety.ts'

const JSON_CORPUS = guidanceData as VerifiedGuidanceDoc[]

const VALID_CATEGORIES = new Set<GuidanceCategory>([
  'employment_rights',
  'platform_safety',
  'personal_safety',
  'digital_safety',
  'financial_literacy',
])

interface IndexedDoc extends VerifiedGuidanceDoc {
  bodyText?: string
}

let cachedSignature = ''
let cachedCorpus: IndexedDoc[] = []

function resolveKnowledgeDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'docs', 'knowledge'),
    path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../../../docs/knowledge'),
  ]
  for (const dir of candidates) {
    if (existsSync(dir)) return dir
  }
  return null
}

function parseFrontmatter(raw: string): {
  meta: Record<string, string>
  body: string
} {
  const cleaned = raw.replace(/^\uFEFF/, '')
  const match = cleaned.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!match) {
    return { meta: {}, body: cleaned }
  }
  const meta: Record<string, string> = {}
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim().toLowerCase()
    const value = line.slice(idx + 1).trim()
    if (key && value) meta[key] = value
  }
  return { meta, body: match[2] }
}

function extractSections(body: string): Record<string, string[]> {
  const sections: Record<string, string[]> = { _root: [] }
  let current = '_root'
  for (const line of body.split(/\r?\n/)) {
    const heading = line.match(/^#{1,3}\s+(.+)$/)
    if (heading) {
      current = heading[1].trim().toLowerCase()
      if (!sections[current]) sections[current] = []
      continue
    }
    sections[current].push(line)
  }
  return sections
}

function pickSectionLines(
  sections: Record<string, string[]>,
  matcher: (heading: string) => boolean
): string[] {
  for (const [heading, lines] of Object.entries(sections)) {
    if (matcher(heading)) return lines
  }
  return []
}

function parseMarkdownDoc(filePath: string, fileName: string): IndexedDoc {
  const raw = readFileSync(filePath, 'utf8')
  const { meta, body } = parseFrontmatter(raw)
  const sections = extractSections(body)
  const slug = fileName
    .replace(/\.md$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')

  const firstHeading = body.match(/^#\s+(.+)$/m)?.[1]?.trim()
  const rawCategory = (meta.category || '') as GuidanceCategory
  const category: GuidanceCategory = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : 'platform_safety'

  const summaryMyLines = pickSectionLines(sections, (h) =>
    h.includes('summary') && h.includes('burmese')
  )
  const summaryEnLines = pickSectionLines(sections, (h) =>
    h.includes('summary') && h.includes('english')
  )
  const fallbackParagraph =
    body
      .split(/\r?\n\r?\n/)
      .map((p) => p.trim())
      .find((p) => p && !p.startsWith('#') && !p.startsWith('-')) || ''

  const summaryMy =
    summaryMyLines.join(' ').trim() || fallbackParagraph.slice(0, 320)
  const summaryEn =
    summaryEnLines.join(' ').trim() || fallbackParagraph.slice(0, 320)

  const bulletsFrom = (lines: string[]) =>
    lines
      .map((l) => l.trim())
      .filter((l) => l.startsWith('- ') || l.startsWith('* '))
      .map((l) => l.slice(2).trim())
      .filter(Boolean)

  const keyPointsMy = bulletsFrom(
    pickSectionLines(sections, (h) => h.includes('key points') && h.includes('burmese'))
  )
  const keyPointsEn = bulletsFrom(
    pickSectionLines(sections, (h) => h.includes('key points') && h.includes('english'))
  )
  const fallbackBullets = bulletsFrom(body.split(/\r?\n/)).slice(0, 5)

  const keywords = (meta.keywords || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean)

  return {
    id: meta.id || `md-${slug}`,
    category,
    sourceTitleMy: meta.title_my || firstHeading || slug,
    sourceTitleEn: meta.title_en || firstHeading || slug,
    publisher: meta.publisher || 'LatTwel Verified Knowledge Base (.md)',
    summaryMy: summaryMy || meta.title_my || firstHeading || slug,
    summaryEn: summaryEn || meta.title_en || firstHeading || slug,
    keyPointsMy: keyPointsMy.length > 0 ? keyPointsMy : fallbackBullets,
    keyPointsEn: keyPointsEn.length > 0 ? keyPointsEn : fallbackBullets,
    keywords,
    bodyText: body,
  }
}

function getCorpus(): IndexedDoc[] {
  const dir = resolveKnowledgeDir()
  if (!dir) return JSON_CORPUS

  const files = readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.md') && f.toLowerCase() !== 'readme.md')
    .sort()

  const sig = files
    .map((f) => {
      const st = statSync(path.join(dir, f))
      return `${f}:${st.mtimeMs}:${st.size}`
    })
    .join('|')

  if (sig === cachedSignature && cachedCorpus.length > 0) {
    return cachedCorpus
  }

  const mdDocs = files.map((f) => parseMarkdownDoc(path.join(dir, f), f))
  const seenIds = new Set<string>()
  const merged: IndexedDoc[] = []

  // Prefer docs/knowledge/*.md first, then merge any additional JSON entries
  for (const doc of [...mdDocs, ...JSON_CORPUS]) {
    if (seenIds.has(doc.id)) continue
    seenIds.add(doc.id)
    merged.push(doc)
  }

  cachedSignature = sig
  cachedCorpus = merged
  return merged
}

const EN_STOPWORDS = new Set([
  'hi', 'hello', 'hey', 'the', 'and', 'for', 'are', 'you', 'your', 'can',
  'how', 'what', 'when', 'where', 'who', 'why', 'with', 'this', 'that',
  'from', 'have', 'has', 'had', 'will', 'would', 'could', 'should', 'about',
  'into', 'our', 'out', 'all', 'not', 'but', 'just', 'like', 'get', 'got',
  'please', 'pls', 'thanks', 'thank', 'yes', 'no', 'ok', 'okay', 'me', 'my',
  'to', 'at', 'in', 'on', 'of', 'is', 'it', 'be', 'do', 'does', 'did', 'am',
  'pm', 'so', 'if', 'or', 'an', 'as', 'by', 'up', 'we', 'us', 'she', 'her',
  'he', 'him', 'they', 'them', 'some', 'any', 'remind', 'reminder', 'alarm',
  'timer', 'after', 'later', 'sec', 'secs', 'second', 'seconds', 'min',
  'mins', 'minute', 'minutes', 'hour', 'hours', 'today', 'tomorrow',
  'morning', 'evening', 'night', 'cook', 'dinner', 'lunch', 'breakfast',
  'water', 'drink', 'clean', 'laundry', 'wash', 'buy', 'market', 'grocery',
  'chore', 'chores', 'sleep', 'wake',
])

const NON_RAG_GREETING_RE =
  /^(hi+|hello+|hey+|good\s*(morning|afternoon|evening|night)|mingalaba|mingalarbar|mingalarpar|nay\s*kaung\s*lar|kyay\s*zu(?:\s*par)?|hote\s*(?:kae|par)|thanks?(?:\s*(?:par|naw))?|thank\s*you(?:\s*(?:par|naw))?|ok(?:ay)?(?:\s*(?:par|pr|naw))?|yes(?:\s*par)?|no(?:\s*par)?|bye|goodbye|how\s+are\s+you|မင်္ဂလာပါ|ဟယ်လို|နေကောင်းလား|ကျေးဇူး(?:တင်ပါတယ်|ပါ(?:ရှင်|နော်)?)|ဟုတ်ကဲ့|အိုကေ|ကောင်းပါပြီ|တာ့တာ)[!.,?\s]*(?:ရှင်|နော်|ခင်ဗျာ)?[!.,?\s]*$/i

const MYANGLISH_RAG_EXPANSIONS: Array<[RegExp, string]> = [
  [/\b(?:sa\s*paw|sapaw|kyo\s*tin\s*ngway)\b/gi, 'upfront deposit scam'],
  [/\b(?:lote\s*kha|lotekha)\b/gi, 'fair pay payout'],
  [/\b(?:a\s*khwint\s*a\s*yay|akhwintayay)\b/gi, 'worker rights'],
  [/\b(?:bay\s*kin|baykin)\b/gi, 'safety protection'],
  [/\b(?:hnaunt\s*shet|yaik\s*hnet|chane\s*chauk)\b/gi, 'harassment personal safety'],
  [/\b(?:upaday|u\s*pa\s*day)\b/gi, 'law rights'],
]

function expandMyanglishForRag(query: string): string {
  let expanded = query
  for (const [pattern, gloss] of MYANGLISH_RAG_EXPANSIONS) {
    if (pattern.test(query)) {
      expanded = `${expanded} ${gloss}`
    }
  }
  return expanded
}

const MY_FILLER_WORDS = [
  'မင်္ဂလာပါ',
  'ဟယ်လို',
  'ကျေးဇူးတင်ပါတယ်',
  'ကျေးဇူးပါ',
  'ဟုတ်ကဲ့',
  'ရှင်',
  'နော်',
  'ပါ',
  'တယ်',
  'လား',
  'မယ်',
  'နေ',
  'က',
  'ကို',
  'မှာ',
  'နဲ့',
  'တွေ',
  'လဲ',
  'ဘာ',
  'ကျွန်မ',
  'သတိပေး',
  'နှိုးပေး',
]

function isNonRagUtterance(query: string): boolean {
  const trimmed = query.trim()
  if (trimmed.length < 2) return true
  return NON_RAG_GREETING_RE.test(trimmed)
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function stemAscii(word: string): string {
  if (word.length < 4) return word
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3)
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2)
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2)
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1)
  if (word.endsWith('e') && word.length > 4) return word.slice(0, -1)
  return word
}

function extractAsciiWords(text: string): Set<string> {
  const matches = text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []
  const out = new Set<string>()
  for (const w of matches) {
    out.add(w)
    const stemmed = stemAscii(w)
    if (stemmed.length >= 3) out.add(stemmed)
  }
  return out
}

function extractMyanmar(text: string): string {
  return (text.match(/[\u1000-\u109F]+/g) ?? []).join('')
}

function cleanMyanmarForRag(text: string): string {
  let cleaned = text
  for (const filler of MY_FILLER_WORDS) {
    cleaned = cleaned.split(filler).join('')
  }
  return extractMyanmar(cleaned)
}

function charNgrams(text: string, n: number): Set<string> {
  const compact = text.toLowerCase().replace(/\s+/g, '')
  const grams = new Set<string>()
  if (compact.length < n) {
    if (compact.length > 0) grams.add(compact)
    return grams
  }
  for (let i = 0; i <= compact.length - n; i += 1) {
    grams.add(compact.slice(i, i + n))
  }
  return grams
}

function scoreDoc(query: string, doc: IndexedDoc): number {
  const qLower = query.toLowerCase().trim()
  if (!qLower) return 0

  let score = 0

  // 1. Exact keyword/phrase hits (word-boundary for ASCII, substring for Myanmar)
  for (const kw of doc.keywords) {
    const kLower = kw.toLowerCase().trim()
    if (!kLower) continue
    const isAscii = /^[a-z0-9\s-]+$/.test(kLower)
    if (isAscii) {
      if (EN_STOPWORDS.has(kLower)) continue
      const kwRegex = new RegExp(`\\b${escapeRegex(kLower)}\\b`, 'i')
      if (kwRegex.test(qLower)) {
        score += kLower.includes(' ') || kLower.length >= 5 ? 6 : 4
      }
    } else if (qLower.includes(kLower)) {
      score += kLower.length >= 4 ? 6 : 4
    }
  }

  // 2. Whole-word English token overlap (non-stopwords only, with light stemming)
  const rawQueryAscii = Array.from(
    new Set(qLower.match(/[a-z0-9]{2,}/g) ?? [])
  ).filter((token) => !EN_STOPWORDS.has(token))
  if (rawQueryAscii.length > 0) {
    const highValueWords = extractAsciiWords(
      `${doc.sourceTitleEn} ${doc.keywords.join(' ')} ${doc.summaryEn}`
    )
    const bodyWords = extractAsciiWords(
      `${doc.keyPointsEn.join(' ')} ${doc.bodyText ?? ''}`
    )
    for (const token of rawQueryAscii) {
      const stemmed = stemAscii(token)
      if (highValueWords.has(token) || highValueWords.has(stemmed)) {
        score += 4.5
      } else if (bodyWords.has(token) || bodyWords.has(stemmed)) {
        score += 1.5
      }
    }
  }

  // 3. Myanmar-only character 3-gram overlap against Myanmar doc text
  const myQuery = cleanMyanmarForRag(query)
  if (myQuery.length >= 4) {
    const myDoc = extractMyanmar(
      `${doc.sourceTitleMy} ${doc.summaryMy} ${doc.keyPointsMy.join(' ')} ${doc.keywords.join(' ')}`
    )
    if (myDoc.length >= 4) {
      const q3 = charNgrams(myQuery, 3)
      const d3 = charNgrams(myDoc, 3)
      let overlap3 = 0
      for (const g of q3) {
        if (d3.has(g)) overlap3 += 1
      }
      if (overlap3 >= 2 && q3.size > 0) {
        score += Math.min(10, (overlap3 / Math.max(3, q3.size)) * 10)
      }
    }
  }

  return score
}

export function toCitation(doc: VerifiedGuidanceDoc): GuidanceCitation {
  return {
    id: doc.id,
    category: doc.category,
    sourceTitleMy: doc.sourceTitleMy,
    sourceTitleEn: doc.sourceTitleEn,
    publisher: doc.publisher,
    summaryMy: doc.summaryMy,
    summaryEn: doc.summaryEn,
    keyPointsMy: doc.keyPointsMy,
    keyPointsEn: doc.keyPointsEn,
  }
}

export function getGuidanceById(id: string): GuidanceCitation | null {
  const doc = getCorpus().find((item) => item.id === id)
  return doc ? toCitation(doc) : null
}

export function getAllGuidanceDocs(): GuidanceCitation[] {
  return getCorpus().map(toCitation)
}

export function getAllGuidanceIds(): Set<string> {
  return new Set(getCorpus().map((doc) => doc.id))
}

export function retrieveVerifiedGuidance(
  query: string,
  topK = 3
): {
  matches: GuidanceCitation[]
  topScore: number
  confident: boolean
  outOfCorpusLegal: boolean
} {
  if (isNonRagUtterance(query)) {
    return {
      matches: [],
      topScore: 0,
      confident: false,
      outOfCorpusLegal: false,
    }
  }

  const expandedQuery = expandMyanglishForRag(query)

  const ranked = getCorpus()
    .map((doc) => ({ doc, score: scoreDoc(expandedQuery, doc) }))
    .filter((item) => item.score >= 4.5)
    .sort((a, b) => b.score - a.score)

  const topScore = ranked[0]?.score ?? 0
  // Threshold: require strong keyword/ngram match to consider query covered
  const explicitOut = hasExplicitOutOfCorpusLegalTopic(query)
  const confident = !explicitOut && topScore >= 4.5
  const outOfCorpusLegal = explicitOut || (isLegalOrRightsQuery(query) && !confident)

  return {
    matches: ranked.slice(0, topK).map((item) => toCitation(item.doc)),
    topScore,
    confident,
    outOfCorpusLegal,
  }
}
