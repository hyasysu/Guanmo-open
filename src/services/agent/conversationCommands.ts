import {
  deleteChatSession,
  loadChatMessages,
  loadRecentChatTurns,
  persistChatMessage,
  persistChatSession,
} from '@/services/database/persistence'

export interface ConversationSessionInput {
  id: string
  title: string
}

export interface ConversationMessageInput {
  id: string
  sessionId: string
  parentId?: string
  role: string
  content: string
  metadata?: string
  createdAt?: number
}

export type LoadedConversationMessageRow = Awaited<ReturnType<typeof loadRecentChatTurns>>[number]

/**
 * Conversation persistence command.
 *
 * The store owns in-memory message state and normalization; this command owns
 * the existing SQLite write/read/delete sequence without changing its format.
 */
export async function persistConversationSession(
  session: ConversationSessionInput,
  messages: readonly ConversationMessageInput[],
): Promise<void> {
  await persistChatSession(session)
  for (const message of messages) {
    await persistChatMessage(message)
  }
}

export function loadRecentConversationTurns(offset: number, limit: number) {
  return loadRecentChatTurns(offset, limit)
}

export async function hasPersistedConversationTurn(sessionId: string, userId?: string, assistantId?: string): Promise<boolean> {
  if (!userId || !assistantId) return false
  const rows = await loadChatMessages(sessionId)
  return rows.some((row) => row.id === userId && row.role === 'user')
    && rows.some((row) => row.id === assistantId && row.role === 'assistant' && row.parent_id === userId)
}

export function deleteConversationSession(sessionId: string): Promise<void> {
  return deleteChatSession(sessionId)
}
