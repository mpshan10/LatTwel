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

function asciiTokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2)
}

function scoreDoc(query: string, doc: IndexedDoc): number {
  const qLower = query.toLowerCase().trim()
  if (!qLower) return 0

  let score = 0

  // 1. Exact keyword/phrase hits (works for both Burmese and English)
  for (const kw of doc.keywords) {
    const kLower = kw.toLowerCase()
    if (qLower.includes(kLower)) {
      score += kLower.length >= 4 ? 5 : 3
    }
  }

  // 2. English token overlap against title + summary + keywords + full .md body
  const docText = `${doc.sourceTitleEn} ${doc.summaryEn} ${doc.keyPointsEn.join(' ')} ${doc.keywords.join(' ')} ${doc.bodyText ?? ''}`.toLowerCase()
  for (const token of asciiTokens(qLower)) {
    if (docText.includes(token)) {
      score += 2.5
    }
  }

  // 3. Burmese-aware character 2-gram & 3-gram overlap (Burmese has no word spaces)
  const myCorpus = `${doc.sourceTitleMy} ${doc.summaryMy} ${doc.keyPointsMy.join(' ')} ${doc.keywords.join(' ')} ${doc.bodyText ?? ''}`
  const q2 = charNgrams(qLower, 2)
  const d2 = charNgrams(myCorpus, 2)
  let overlap2 = 0
  for (const g of q2) {
    if (d2.has(g)) overlap2 += 1
  }
  if (q2.size > 0) {
    score += (overlap2 / Math.max(4, q2.size)) * 6
  }

  const q3 = charNgrams(qLower, 3)
  const d3 = charNgrams(myCorpus, 3)
  let overlap3 = 0
  for (const g of q3) {
    if (d3.has(g)) overlap3 += 1
  }
  if (q3.size > 0) {
    score += (overlap3 / Math.max(3, q3.size)) * 8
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
  const ranked = getCorpus()
    .map((doc) => ({ doc, score: scoreDoc(query, doc) }))
    .filter((item) => item.score > 1.5)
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
