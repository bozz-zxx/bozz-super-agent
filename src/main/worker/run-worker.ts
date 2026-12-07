import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { eq } from 'drizzle-orm'
import type { WorkerRunResult } from '@shared/types/ipc'
import { runClaudePrint, type ClaudeImage } from '../agents/claude-print'
import type { AppDatabase } from '../database/database'
import { agentSessions, agents, conversations } from '../database/schema'
import { createLogger } from '../logging/logger'

const logger = createLogger('worker')

export async function runWorker(
  db: AppDatabase,
  text: string,
  images: ClaudeImage[] = [],
): Promise<WorkerRunResult> {
  const agentId = await db.settings.get('agent.defaultId')
  if (!agentId) throw new Error('没有选定 Worker')
  const agent = await db.orm.select().from(agents).where(eq(agents.id, agentId)).get()
  if (!agent?.cliPath || agent.status !== 'ready' || !agent.enabled) {
    throw new Error('Worker 未连接')
  }
  if (agent.type !== 'claude_code') {
    throw new Error('当前 Worker 还不能执行任务')
  }

  const now = Date.now()
  const sessionId = `sess_${randomUUID()}`
  const prompt = text || '请看这些图片'
  const title = (text || '图片').replace(/\s+/g, ' ').slice(0, 32)
  await db.orm.insert(agentSessions).values({
    id: sessionId,
    agentId: agent.id,
    title,
    description: '',
    summary: '',
    status: 'running',
    createdAt: now,
    updatedAt: now,
    lastActiveAt: now,
  }).run()

  logger.info('run', { agentId: agent.id, sessionId, chars: prompt.length, images: images.length })
  try {
    const result = await runClaudePrint(agent.cliPath, prompt, homedir(), images)
    const finished = Date.now()
    await db.orm
      .update(agentSessions)
      .set({
        status: 'idle',
        externalSessionId: result.sessionId,
        summary: result.reply.slice(0, 500),
        updatedAt: finished,
        lastActiveAt: finished,
      })
      .where(eq(agentSessions.id, sessionId))
      .run()
    await db.orm.insert(conversations).values({
      id: `conv_${randomUUID()}`,
      userMessage: images.length > 0 ? `${prompt}\n[${images.length} 张图片]` : prompt,
      selectedAgentId: agent.id,
      selectedSessionId: sessionId,
      routingReason: 'worker',
      assistantMessage: result.reply,
      status: 'completed',
      createdAt: now,
      completedAt: finished,
    }).run()
    return { reply: result.reply, sessionId, agentName: agent.name }
  } catch (error) {
    const message = error instanceof Error ? error.message : '执行失败'
    await db.orm
      .update(agentSessions)
      .set({ status: 'error', statusDetail: message.slice(0, 500), updatedAt: Date.now() })
      .where(eq(agentSessions.id, sessionId))
      .run()
    throw error
  }
}
