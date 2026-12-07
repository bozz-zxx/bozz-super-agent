import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const agentTypes = ['claude_code', 'codex', 'opencode'] as const
export const agentStatuses = ['unknown', 'ready', 'missing', 'error'] as const
export const sessionStatuses = ['idle', 'running', 'waiting', 'error', 'archived'] as const
export const conversationStatuses = ['pending', 'running', 'completed', 'failed'] as const

export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type', { enum: agentTypes }).notNull(),
  cliPath: text('cli_path'),
  capabilities: text('capabilities').notNull().default('{}'),
  description: text('description').notNull().default(''),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  status: text('status', { enum: agentStatuses }).notNull().default('unknown'),
  createdAt: integer('created_at', { mode: 'number' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
})

export const agentSessions = sqliteTable(
  'agent_sessions',
  {
    id: text('id').primaryKey(),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'restrict' }),
    externalSessionId: text('external_session_id'),
    title: text('title').notNull().default(''),
    description: text('description').notNull().default(''),
    summary: text('summary').notNull().default(''),
    embedding: text('embedding'),
    status: text('status', { enum: sessionStatuses }).notNull().default('idle'),
    statusDetail: text('status_detail'),
    lastActiveAt: integer('last_active_at', { mode: 'number' }),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    index('agent_sessions_agent_id_idx').on(table.agentId),
    index('agent_sessions_status_idx').on(table.status),
    index('agent_sessions_last_active_idx').on(table.lastActiveAt),
  ],
)

export const conversationSummaries = sqliteTable(
  'conversation_summaries',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => agentSessions.id, { onDelete: 'cascade' }),
    turnNumber: integer('turn_number', { mode: 'number' }).notNull(),
    userSummary: text('user_summary').notNull(),
    assistantSummary: text('assistant_summary').notNull(),
    embedding: text('embedding'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
  },
  (table) => [
    uniqueIndex('conversation_summaries_session_turn_idx').on(table.sessionId, table.turnNumber),
    index('conversation_summaries_session_id_idx').on(table.sessionId),
  ],
)

export const conversations = sqliteTable(
  'conversations',
  {
    id: text('id').primaryKey(),
    userMessage: text('user_message').notNull(),
    selectedAgentId: text('selected_agent_id').references(() => agents.id, { onDelete: 'set null' }),
    selectedSessionId: text('selected_session_id').references(() => agentSessions.id, {
      onDelete: 'set null',
    }),
    routingReason: text('routing_reason'),
    assistantMessage: text('assistant_message'),
    status: text('status', { enum: conversationStatuses }).notNull().default('pending'),
    errorMessage: text('error_message'),
    createdAt: integer('created_at', { mode: 'number' }).notNull(),
    completedAt: integer('completed_at', { mode: 'number' }),
  },
  (table) => [
    index('conversations_created_at_idx').on(table.createdAt),
    index('conversations_session_id_idx').on(table.selectedSessionId),
    index('conversations_agent_id_idx').on(table.selectedAgentId),
  ],
)

export const settings = sqliteTable(
  'settings',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    key: text('key').notNull().unique(),
    value: text('value').notNull(),
    updatedAt: integer('updated_at', { mode: 'number' }).notNull(),
  },
  (table) => [uniqueIndex('settings_key_idx').on(table.key)],
)
