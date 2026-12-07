import path from 'node:path'
import { drizzle, type SqliteRemoteDatabase } from 'drizzle-orm/sqlite-proxy'
import { DB_FILENAME } from '@shared/constants/app'
import { latestMigrationId, migrate } from './migrate'
import { recoverStaleSessions } from './recovery'
import { SettingsRepository } from './repositories/settings.repository'
import * as schema from './schema'
import { openSqlite, type SqliteDatabase } from './sqlite'

export type AppOrm = SqliteRemoteDatabase<typeof schema>

type ProxyMethod = 'all' | 'get' | 'values' | 'run'

function execute(sqlite: SqliteDatabase, sql: string, params: unknown[], method: ProxyMethod) {
  const statement = sqlite.prepare(sql)
  if (method === 'run') {
    const info = statement.run(...params)
    return { rows: [] as unknown[][], changes: info.changes, lastInsertRowid: info.lastInsertRowid }
  }
  if (method === 'get') {
    return { rows: statement.raw().get(...params) ?? null }
  }
  return { rows: statement.raw().all(...params) }
}

export type AppDatabase = {
  path: string
  sqlite: SqliteDatabase
  orm: AppOrm
  settings: SettingsRepository
  close: () => void
}

export function openAppDatabase(dbPath: string): AppDatabase {
  const sqlite = openSqlite(dbPath)
  migrate(sqlite)
  recoverStaleSessions(sqlite)
  const orm = drizzle(async (sql, params, method) => {
    return execute(sqlite, sql, params, method) as { rows: never[] }
  }, { schema })
  return {
    path: dbPath,
    sqlite,
    orm,
    settings: new SettingsRepository(orm),
    close() {
      sqlite.close()
    },
  }
}

export function databasePath(userData: string): string {
  return path.join(userData, 'data', DB_FILENAME)
}

let current: AppDatabase | null = null

export function initAppDatabase(userData: string): AppDatabase {
  if (current) return current
  current = openAppDatabase(databasePath(userData))
  return current
}

export function getAppDatabase(): AppDatabase {
  if (!current) throw new Error('数据库尚未初始化')
  return current
}

export function closeAppDatabase(): void {
  const db = current
  current = null
  db?.close()
}

export function listUserTables(db: AppDatabase): string[] {
  return db.sqlite
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type IN ('table', 'shadow')
         AND name NOT LIKE 'sqlite_%'
       ORDER BY name`,
    )
    .all()
    .map((row) => String(row.name))
}

export function readMigrationId(db: AppDatabase): string | null {
  return latestMigrationId(db.sqlite)
}
