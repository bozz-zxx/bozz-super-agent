import { asc, desc, eq } from 'drizzle-orm'
import type { AgentType, ChatMessage, SessionListItem } from '@shared/types/ipc'
import type { AppOrm } from '../database'
import { agentSessions, agents, conversations } from '../schema'

const AGENT_IDS: Record<AgentType, string> = {
  claude_code: 'agent_claude_code',
  codex: 'agent_codex',
  opencode: 'agent_opencode',
}

export class CatalogRepository {
  constructor(private readonly orm: AppOrm) {}

  async saveAvailableAgent(input: {
    type: AgentType
    name: string
    cliPath: string
    version: string | null
  }): Promise<string> {
    const now = Date.now()
    const id = AGENT_IDS[input.type]
    await this.orm
      .insert(agents)
      .values({
        id,
        name: input.name,
        type: input.type,
        cliPath: input.cliPath,
        capabilities: JSON.stringify({ version: input.version }),
        description: input.version ?? '',
        enabled: true,
        status: 'ready',
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: agents.id,
        set: {
          name: input.name,
          cliPath: input.cliPath,
          capabilities: JSON.stringify({ version: input.version }),
          description: input.version ?? '',
          enabled: true,
          status: 'ready',
          updatedAt: now,
        },
      })
      .run()
    return id
  }

  async markMissing(type: AgentType): Promise<void> {
    const id = AGENT_IDS[type]
    const existing = await this.orm.select().from(agents).where(eq(agents.id, id)).get()
    if (!existing) return
    await this.orm
      .update(agents)
      .set({ status: 'missing', updatedAt: Date.now() })
      .where(eq(agents.id, id))
      .run()
  }

  async listSessions(): Promise<SessionListItem[]> {
    const rows = await this.orm
      .select({
        id: agentSessions.id,
        title: agentSessions.title,
        summary: agentSessions.summary,
        status: agentSessions.status,
        agentName: agents.name,
        lastActiveAt: agentSessions.lastActiveAt,
        updatedAt: agentSessions.updatedAt,
      })
      .from(agentSessions)
      .innerJoin(agents, eq(agentSessions.agentId, agents.id))
      .orderBy(desc(agentSessions.updatedAt))
      .all()
    return rows
      .filter((row) => row.status !== 'archived')
      .map((row) => ({
        id: row.id,
        title: row.title || '未命名',
        summary: row.summary,
        status: row.status,
        agentName: row.agentName,
        lastActiveAt: row.lastActiveAt ?? row.updatedAt,
      }))
  }

  async listHistory(): Promise<ChatMessage[]> {
    const rows = await this.orm
      .select({
        userMessage: conversations.userMessage,
        assistantMessage: conversations.assistantMessage,
        summary: agentSessions.summary,
      })
      .from(conversations)
      .leftJoin(agentSessions, eq(conversations.selectedSessionId, agentSessions.id))
      .where(eq(conversations.status, 'completed'))
      .orderBy(asc(conversations.createdAt))
      .all()
    const messages: ChatMessage[] = []
    for (const row of rows) {
      messages.push({ role: 'user', text: row.userMessage })
      const reply = row.assistantMessage || row.summary
      if (reply) messages.push({ role: 'assistant', text: reply })
    }
    return messages
  }
}
