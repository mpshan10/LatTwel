import type { AssistantContextHint, AssistantMessage } from '../../types/assistant.ts'
import type { LearningPartnerRequest, PeerWorkerSummary } from '../../types/domain.ts'

export function historyFor(messages: AssistantMessage[], hint?: AssistantContextHint) {
  const matching = hint?.focusTopic === 'matching'
  return messages.filter(message => Boolean(message.matching) === matching).slice(-8)
    .map(({ role, text }) => ({ role, text: text.slice(0, 1000) }))
}

export function previewMatching(raw: string | null, enabled?: boolean) {
  if (raw === null) return enabled ?? true
  try {
    return JSON.parse(raw)?.peerMatchingEnabled === true
  } catch {
    return false
  }
}

export function matchingContext(opportunityId?: string): AssistantContextHint {
  return opportunityId
    ? { page: 'opportunity-detail', opportunityId, focusTopic: 'matching' }
    : { page: 'other', focusTopic: 'matching' }
}

export function canOpenPeer(id: string, circle: {
  currentPeer: PeerWorkerSummary | null
  peerMatchingEnabled: boolean
  peers: PeerWorkerSummary[]
  partnerRequests: LearningPartnerRequest[]
}): boolean {
  const { currentPeer, peerMatchingEnabled, peers, partnerRequests } = circle
  if (!currentPeer || currentPeer.id === id || !peerMatchingEnabled) return false
  if (!peers.some(peer => peer.id === id && peer.peer_matching_enabled)) return false
  return !partnerRequests.some(request =>
    (request.recipient_id === id || request.sender_id === id) &&
    request.status === 'declined'
  )
}
