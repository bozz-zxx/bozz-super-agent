import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, it } from 'node:test'
import { eq } from 'drizzle-orm'
import { openAppDatabase, type AppDatabase } from '../src/main/database/database'
import { deserializeEmbedding, serializeEmbedding } from '../src/main/database/embedding'
import { toFtsQuery } from '../src/main/database/fts'
import { CatalogRepository } from '../src/main/database/repositories/catalog.repository'
import { agentSessions, agents, conversationSummaries, conversations } from '../src/main/database/schema'

const directories: string[] = []

function createDatabase(): AppDatabase {
  const dir = mkdtempSync(path.join(tmpdir(), 'agent-router-db-'))
  directories.push(dir)
  return openAppDatabase(path.join(dir, 'app.sqlite'))
}

afterEach(() => {
  while (directories.length > 0) {
    rmSync(directories.pop()!, { recursive: true, force: true })
  }
})

describe('database', () => {
  it('初始化表、设置读写，并忽略密钥字段', async () => {
    const db = createDatabase()
    await db.settings.set('ui.theme', 'dark')
    await db.settings.set('secret.llm.apiKey', 'ciphertext')
    assert.equal(await db.settings.get('ui.theme'), 'dark')
    await db.settings.set('ui.theme', 'light')
    assert.equal(await db.settings.get('ui.theme'), 'light')
    assert.deepEqual(
      (await db.settings.listPublic()).map((item) => item.key),
      ['ui.theme'],
    )
    const tables = db.sqlite
      .prepare(`SELECT name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'`)
      .all()
      .map((row) => String(row.name))
    for (const name of ['agents', 'agent_sessions', 'conversation_summaries', 'conversations', 'settings', 'session_search', 'summary_search']) {
      assert.ok(tables.includes(name), name)
    }
    db.close()
  })

  it('FTS5 跟随 Session 与摘要更新', async () => {
    const db = createDatabase()
    const now = Date.now()
    await db.orm.insert(agents).values({
      id: 'agent_test',
      name: 'Claude',
      type: 'claude_code',
      capabilities: '{}',
      description: '',
      enabled: true,
      status: 'unknown',
      createdAt: now,
      updatedAt: now,
    }).run()
    await db.orm.insert(agentSessions).values({
      id: 'session_test',
      agentId: 'agent_test',
      title: 'Next.js 缓存研究',
      description: '研究 App Router',
      summary: '正在整理 cache 机制',
      embedding: serializeEmbedding([1, 0, 0]),
      status: 'idle',
      createdAt: now,
      updatedAt: now,
    }).run()
    const matched = db.sqlite
      .prepare('SELECT rowid FROM session_search WHERE session_search MATCH ?')
      .all(toFtsQuery('缓存'))
    assert.equal(matched.length, 1)

    await db.orm.insert(conversationSummaries).values({
      id: 'summary_test',
      sessionId: 'session_test',
      turnNumber: 1,
      userSummary: '用户要求研究缓存',
      assistantSummary: '整理了缓存层级',
      createdAt: now,
    }).run()
    const summaryMatch = db.sqlite
      .prepare('SELECT rowid FROM summary_search WHERE summary_search MATCH ?')
      .all(toFtsQuery('缓存'))
    assert.equal(summaryMatch.length, 1)

    const stored = await db.orm.select().from(agentSessions).where(eq(agentSessions.id, 'session_test')).get()
    assert.deepEqual(deserializeEmbedding(stored?.embedding), [1, 0, 0])
    db.close()
  })

  it('重启后把运行中的 Session 标为错误', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'agent-router-db-'))
    directories.push(dir)
    const dbPath = path.join(dir, 'app.sqlite')
    const db = openAppDatabase(dbPath)
    const now = Date.now()
    await db.orm.insert(agents).values({
      id: 'agent_test',
      name: 'Codex',
      type: 'codex',
      capabilities: '{}',
      description: '',
      enabled: true,
      status: 'unknown',
      createdAt: now,
      updatedAt: now,
    }).run()
    db.sqlite.prepare(
      `INSERT INTO agent_sessions (
        id, agent_id, title, description, summary, status, created_at, updated_at
      ) VALUES (?, ?, '', '', '', 'running', ?, ?)`,
    ).run('session_running', 'agent_test', now, now)
    db.sqlite.prepare(
      `INSERT INTO agent_sessions (
        id, agent_id, title, description, summary, status, created_at, updated_at
      ) VALUES (?, ?, '', '', '', 'waiting', ?, ?)`,
    ).run('session_waiting', 'agent_test', now, now)
    db.close()

    const reopened = openAppDatabase(dbPath)
    const running = await reopened.orm.select().from(agentSessions).where(eq(agentSessions.id, 'session_running')).get()
    const waiting = await reopened.orm.select().from(agentSessions).where(eq(agentSessions.id, 'session_waiting')).get()
    assert.equal(running?.status, 'error')
    assert.match(running?.statusDetail ?? '', /错误/)
    assert.equal(waiting?.status, 'idle')
    reopened.close()
  })

  it('拒绝没有对应 Agent 的 Session', () => {
    const db = createDatabase()
    assert.throws(() => {
      db.sqlite.prepare(
        `INSERT INTO agent_sessions (
          id, agent_id, title, description, summary, status, created_at, updated_at
        ) VALUES ('session_orphan', 'missing', '', '', '', 'idle', 1, 1)`,
      ).run()
    })
    db.close()
  })

  it('重复打开不会重复迁移', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'agent-router-db-'))
    directories.push(dir)
    const dbPath = path.join(dir, 'app.sqlite')
    const first = openAppDatabase(dbPath)
    first.close()
    const second = openAppDatabase(dbPath)
    const count = second.sqlite.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get()
    assert.equal(Number(count?.count), 2)
    second.close()
  })

  it('能读回已完成的问答', async () => {
    const db = createDatabase()
    const now = Date.now()
    await db.orm.insert(agents).values({
      id: 'agent_claude_code',
      name: 'Claude Code',
      type: 'claude_code',
      capabilities: '{}',
      description: '',
      enabled: true,
      status: 'ready',
      createdAt: now,
      updatedAt: now,
    }).run()
    await db.orm.insert(agentSessions).values({
      id: 'sess_old',
      agentId: 'agent_claude_code',
      title: '旧问题',
      description: '',
      summary: '旧回答',
      status: 'idle',
      createdAt: now,
      updatedAt: now,
    }).run()
    await db.orm.insert(conversations).values({
      id: 'conv_old',
      userMessage: '旧问题',
      selectedAgentId: 'agent_claude_code',
      selectedSessionId: 'sess_old',
      status: 'completed',
      createdAt: now,
    }).run()
    await db.orm.insert(conversations).values({
      id: 'conv_new',
      userMessage: '新问题',
      assistantMessage: '新回答',
      selectedAgentId: 'agent_claude_code',
      selectedSessionId: 'sess_old',
      status: 'completed',
      createdAt: now + 1,
    }).run()
    const history = await new CatalogRepository(db.orm).listHistory()
    assert.deepEqual(history.map((item) => item.text), ['旧问题', '旧回答', '新问题', '新回答'])
    db.close()
  })
})
