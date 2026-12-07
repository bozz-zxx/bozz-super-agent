export const migration0001 = {
  id: '0001_init',
  sql: `
CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('claude_code', 'codex', 'opencode')),
  cli_path TEXT,
  capabilities TEXT NOT NULL DEFAULT '{}',
  description TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'unknown' CHECK (status IN ('unknown', 'ready', 'missing', 'error')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE agent_sessions (
  id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL REFERENCES agents(id) ON DELETE RESTRICT,
  external_session_id TEXT,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  embedding TEXT,
  status TEXT NOT NULL DEFAULT 'idle' CHECK (status IN ('idle', 'running', 'waiting', 'error', 'archived')),
  status_detail TEXT,
  last_active_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX agent_sessions_agent_id_idx ON agent_sessions(agent_id);
CREATE INDEX agent_sessions_status_idx ON agent_sessions(status);
CREATE INDEX agent_sessions_last_active_idx ON agent_sessions(last_active_at);

CREATE TABLE conversation_summaries (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
  turn_number INTEGER NOT NULL,
  user_summary TEXT NOT NULL,
  assistant_summary TEXT NOT NULL,
  embedding TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE (session_id, turn_number)
);

CREATE INDEX conversation_summaries_session_id_idx ON conversation_summaries(session_id);

CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  user_message TEXT NOT NULL,
  selected_agent_id TEXT REFERENCES agents(id) ON DELETE SET NULL,
  selected_session_id TEXT REFERENCES agent_sessions(id) ON DELETE SET NULL,
  routing_reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  error_message TEXT,
  created_at INTEGER NOT NULL,
  completed_at INTEGER
);

CREATE INDEX conversations_created_at_idx ON conversations(created_at);
CREATE INDEX conversations_session_id_idx ON conversations(selected_session_id);
CREATE INDEX conversations_agent_id_idx ON conversations(selected_agent_id);

CREATE TABLE settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE VIRTUAL TABLE session_search USING fts5(
  title,
  description,
  summary,
  content='agent_sessions',
  content_rowid='rowid',
  tokenize='unicode61'
);

CREATE TRIGGER agent_sessions_ai AFTER INSERT ON agent_sessions BEGIN
  INSERT INTO session_search(rowid, title, description, summary)
  VALUES (new.rowid, cjk_fold(new.title), cjk_fold(new.description), cjk_fold(new.summary));
END;

CREATE TRIGGER agent_sessions_ad AFTER DELETE ON agent_sessions BEGIN
  INSERT INTO session_search(session_search, rowid, title, description, summary)
  VALUES ('delete', old.rowid, cjk_fold(old.title), cjk_fold(old.description), cjk_fold(old.summary));
END;

CREATE TRIGGER agent_sessions_au AFTER UPDATE ON agent_sessions BEGIN
  INSERT INTO session_search(session_search, rowid, title, description, summary)
  VALUES ('delete', old.rowid, cjk_fold(old.title), cjk_fold(old.description), cjk_fold(old.summary));
  INSERT INTO session_search(rowid, title, description, summary)
  VALUES (new.rowid, cjk_fold(new.title), cjk_fold(new.description), cjk_fold(new.summary));
END;

CREATE VIRTUAL TABLE summary_search USING fts5(
  user_summary,
  assistant_summary,
  content='conversation_summaries',
  content_rowid='rowid',
  tokenize='unicode61'
);

CREATE TRIGGER conversation_summaries_ai AFTER INSERT ON conversation_summaries BEGIN
  INSERT INTO summary_search(rowid, user_summary, assistant_summary)
  VALUES (new.rowid, cjk_fold(new.user_summary), cjk_fold(new.assistant_summary));
END;

CREATE TRIGGER conversation_summaries_ad AFTER DELETE ON conversation_summaries BEGIN
  INSERT INTO summary_search(summary_search, rowid, user_summary, assistant_summary)
  VALUES ('delete', old.rowid, cjk_fold(old.user_summary), cjk_fold(old.assistant_summary));
END;

CREATE TRIGGER conversation_summaries_au AFTER UPDATE ON conversation_summaries BEGIN
  INSERT INTO summary_search(summary_search, rowid, user_summary, assistant_summary)
  VALUES ('delete', old.rowid, cjk_fold(old.user_summary), cjk_fold(old.assistant_summary));
  INSERT INTO summary_search(rowid, user_summary, assistant_summary)
  VALUES (new.rowid, cjk_fold(new.user_summary), cjk_fold(new.assistant_summary));
END;
`,
}
