import type { SqliteDatabase } from './sqlite'
import { migration0001 } from './migrations/0001_init'
import { migration0002 } from './migrations/0002_assistant_message'

const MIGRATIONS = [migration0001, migration0002]

export function migrate(db: SqliteDatabase): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      applied_at INTEGER NOT NULL
    )
  `)

  const applied = new Set(
    db
      .prepare('SELECT id FROM schema_migrations')
      .all()
      .map((row) => String(row.id)),
  )

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.id)) continue
    const apply = db.transaction(() => {
      db.exec(migration.sql)
      db.prepare('INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)').run(
        migration.id,
        Date.now(),
      )
    })
    apply()
  }
}

export function latestMigrationId(db: SqliteDatabase): string | null {
  const row = db
    .prepare('SELECT id FROM schema_migrations ORDER BY applied_at DESC, id DESC LIMIT 1')
    .get()
  return row ? String(row.id) : null
}
