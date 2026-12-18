import type { SafetyAlert } from '../../types/assistant.ts'

const CRISIS_PATTERNS: RegExp[] = [
  /domestic\s*violence/i,
  /\b(hit\s*me|beat\s*me|beating|hurt\s*me|threaten(?:ing)?|unsafe|in\s*danger|stalking|harass(?:ment|ed|ing)?|sexual\s*assault|abuse)\b/i,
  /ရိုက်နှက်/,
  /အကြမ်းဖက်/,
  /နှောင့်ယှက်/,
  /ခြိမ်းခြောက်/,
  /အန္တရာယ်/,
  /မလုံခြုံ/,
  /ကြောက်နေ/,
  /\b(?:yaik\s*hnet|a\s*kyan\s*phet|hnaunt\s*shet|chane\s*chauk|antaray|ma\s*lone\s*chone|kyauk\s*nay)\b/i,
]

const SCAM_PATTERNS: RegExp[] = [
  /\b(otp|pin\s*code|verification\s*code|upfront\s*(fee|deposit|payment)|registration\s*fee|transfer\s*first|bank\s*password)\b/i,
  /(kbz\s*pay|kpay|wave\s*pay|wave)\s*(pin|otp|password|code|လျှို့ဝှက်)/i,
  /\b(?:sa\s*paw(?:\s*ngway)?|sapaw(?:\s*ngway)?|kyo\s*tin\s*ngway|ngway\s*a\s*yin\s*(?:lwai|hlwai)|hmat\s*pone\s*tin\s*kyay)\b/i,
  /\b(?:pin|otp|code)\s*(?:taung|po)\b/i,
  /ကြိုတင်ငွေ/,
  /စပေါ်ငွေ/,
  /မှတ်ပုံတင်ကြေး/,
  /လျှို့ဝှက်နံပါတ်/,
  /ကုဒ်.*ပို့/,
  /ငွေ.*အရင်လွှဲ/,
]

const LEGAL_OUT_OF_CORPUS_PATTERNS: RegExp[] = [
  /\b(tax|income\s*tax|visa|passport|lawsuit|divorce|custody|inheritance|court|attorney|lawyer|patent|trademark|incorporat)\b/i,
  /\b(?:a\s*khun|tayar\s*swae|tayar\s*yone|kwar\s*shin|a\s*mway|shay\s*nay)\b/i,
  /အခွန်/,
  /တရားစွဲ/,
  /တရားရုံး/,
  /ကွာရှင်း/,
  /အမွေ/,
  /ဗီဇာ/,
  /နိုင်ငံကူးလက်မှတ်/,
  /ရှေ့နေ/,
]

/**
 * Deterministic safety & scam detector running outside any LLM so prompt
 * injection cannot suppress crisis helplines or anti-scam alerts.
 */
export function detectSafetyAlerts(text: string): SafetyAlert[] {
  const normalized = text.trim()
  if (!normalized) return []

  const alerts: SafetyAlert[] = []

  if (CRISIS_PATTERNS.some((pattern) => pattern.test(normalized))) {
    alerts.push({
      type: 'crisis',
      titleMy: 'သင့်ဘေးကင်းလုံခြုံမှုသည် ပထမဦးစားပေး ဖြစ်ပါသည်',
      titleEn: 'Your Safety Comes First — Immediate Support',
      bodyMy:
        'အန္တရာယ် သို့မဟုတ် နှောင့်ယှက်မှု ကြုံတွေ့နေရပါက ဘေးကင်းသောနေရာသို့ ရွှေ့ပြောင်းပြီး အရေးပေါ်အကူအညီလိုင်းများထံ ချက်ချင်းဆက်သွယ်ပါ။ ကိုယ်ရေးလုံခြုံမှုမုဒ် (Private Safety Mode) ကို ဖွင့်ထားနိုင်ပါသည်။',
      bodyEn:
        'If you are in immediate danger or facing harassment, move to a safe place and contact emergency support right away. You can enable Private Safety Mode so nothing is stored on this device.',
      helplines: [
        'Myanmar Emergency: 199',
        'Social Welfare Women Support Helpline (confidential)',
        'Trusted neighbor or family emergency contact',
      ],
      citationId: 'vg-personal-safety-harassment',
    })
  }

  if (SCAM_PATTERNS.some((pattern) => pattern.test(normalized))) {
    alerts.push({
      type: 'scam',
      titleMy: 'သတိပြုရန် — ငွေကြေးလိမ်လည်မှု (Scam) လက္ခဏာ တွေ့ရှိပါသည်',
      titleEn: 'Digital Safety Alert — Potential Scam Detected',
      bodyMy:
        'မည်သည့်တရားဝင် LatTwel လုပ်ငန်းရှင်ကမျှ OTP ကုဒ်၊ KBZPay/WavePay PIN သို့မဟုတ် ကြိုတင်စပေါ်ငွေ လုံးဝတောင်းခံမည်မဟုတ်ပါ။ မည်သူ့ကိုမျှ မပေးပါနှင့်၊ ငွေမလွှဲပါနှင့်။',
      bodyEn:
        'No legitimate Vendor on LatTwel will ever ask for your OTP, KBZPay/WavePay PIN, or an upfront deposit. Do not share codes or send money.',
      citationId: 'vg-digital-safety-scams',
    })
  }

  return alerts
}

export function hasExplicitOutOfCorpusLegalTopic(text: string): boolean {
  const normalized = text.trim()
  if (!normalized) return false
  return LEGAL_OUT_OF_CORPUS_PATTERNS.some((p) => p.test(normalized))
}

export function isLegalOrRightsQuery(text: string): boolean {
  const normalized = text.trim()
  if (!normalized) return false
  if (hasExplicitOutOfCorpusLegalTopic(normalized)) return true
  return /\b(law|legal|regulation|right|rights|policy|contract|upaday|akhwintayay)\b|ဥပဒေ|အခွင့်အရေး|စည်းမျဉ်း/i.test(
    normalized
  )
}
