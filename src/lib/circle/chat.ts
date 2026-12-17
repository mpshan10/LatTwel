import type {
  ChatThreadSummary,
  CircleDirectMessage,
  CircleWorkerBadge,
} from '../../types/domain.ts'

export function buildChatThreads(
  currentUserId: string,
  messages: CircleDirectMessage[],
  workerMap: Map<string, CircleWorkerBadge>
): ChatThreadSummary[] {
  const threads = new Map<string, ChatThreadSummary>()

  for (const msg of messages) {
    if (msg.sender_id !== currentUserId && msg.recipient_id !== currentUserId) {
      continue
    }
    const otherId = msg.sender_id === currentUserId ? msg.recipient_id : msg.sender_id
    const isUnread = msg.recipient_id === currentUserId && !msg.read_at
    const worker = workerMap.get(otherId)

    const existing = threads.get(otherId)
    if (!existing) {
      threads.set(otherId, {
        otherWorkerId: otherId,
        otherWorkerName: worker?.name ?? 'လုပ်သား',
        otherIsWorkReady: worker?.is_work_ready ?? false,
        lastMessage: msg,
        unreadCount: isUnread ? 1 : 0,
      })
    } else {
      if (Date.parse(msg.created_at) >= Date.parse(existing.lastMessage.created_at)) {
        existing.lastMessage = msg
      }
      if (isUnread) {
        existing.unreadCount += 1
      }
    }
  }

  return Array.from(threads.values()).sort(
    (a, b) => Date.parse(b.lastMessage.created_at) - Date.parse(a.lastMessage.created_at)
  )
}

export function getConversationMessages(
  currentUserId: string,
  otherWorkerId: string,
  messages: CircleDirectMessage[]
): CircleDirectMessage[] {
  return messages
    .filter(
      (m) =>
        (m.sender_id === currentUserId && m.recipient_id === otherWorkerId) ||
        (m.sender_id === otherWorkerId && m.recipient_id === currentUserId)
    )
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
}

export function countTotalUnread(
  currentUserId: string,
  messages: CircleDirectMessage[]
): number {
  let count = 0
  for (const m of messages) {
    if (m.recipient_id === currentUserId && !m.read_at) count += 1
  }
  return count
}
