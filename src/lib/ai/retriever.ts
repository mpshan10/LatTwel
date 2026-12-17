import guidanceData from '../data/verified-guidance.json' with { type: 'json' }
import type { GuidanceCitation, VerifiedGuidanceDoc } from '../../types/assistant.ts'
import {
  hasExplicitOutOfCorpusLegalTopic,
  isLegalOrRightsQuery,
} from './safety.ts'

const CORPUS = guidanceData as VerifiedGuidanceDoc[]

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

function scoreDoc(query: string, doc: VerifiedGuidanceDoc): number {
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

  // 2. English token overlap against title + summary + keywords
  const docText = `${doc.sourceTitleEn} ${doc.summaryEn} ${doc.keyPointsEn.join(' ')} ${doc.keywords.join(' ')}`.toLowerCase()
  for (const token of asciiTokens(qLower)) {
    if (docText.includes(token)) {
      score += 2.5
    }
  }

  // 3. Burmese-aware character 2-gram & 3-gram overlap (Burmese has no word spaces)
  const myCorpus = `${doc.sourceTitleMy} ${doc.summaryMy} ${doc.keyPointsMy.join(' ')} ${doc.keywords.join(' ')}`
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
  const doc = CORPUS.find((item) => item.id === id)
  return doc ? toCitation(doc) : null
}

export function getAllGuidanceIds(): Set<string> {
  return new Set(CORPUS.map((doc) => doc.id))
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
  const ranked = CORPUS.map((doc) => ({ doc, score: scoreDoc(query, doc) }))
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
