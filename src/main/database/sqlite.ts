import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite'
import { foldCjk } from './fts'

export type RunResult = {
  changes: number
  lastInsertRowid: number
}

type RawStatement = {
  get: (...params: unknown[]) => unknown[] | undefined
  all: (...params: unknown[]) => unknown[][]
}

export type SqliteStatement = {
  run: (...params: unknown[]) => RunResult
  get: (...params: unknown[]) => Record<string, unknown> | undefined
  all: (...params: unknown[]) => Record<string, unknown>[]
  raw: () => RawStatement
}

export type SqliteTransaction = {
  deferred: (...args: unknown[]) => unknown
  immediate: (...args: unknown[]) => unknown
  exclusive: (...args: unknown[]) => unknown
}

export type SqliteDatabase = {
  prepare: (sql: string) => SqliteStatement
  exec: (sql: string) => void
  transaction: <T>(fn: (...args: unknown[]) => T) => ((...args: unknown[]) => T) & SqliteTransaction
  close: () => void
}

function normalizeParam(value: unknown): SQLInputValue {
  if (value === undefined || value === null) return null
  if (typeof value === 'boolean') return value ? 1 : 0
  if (typeof value === 'bigint') return Number(value)
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value instanceof Uint8Array) return value
  throw new Error('不支持的 SQL 参数类型')
}

function openRaw(filename: string): DatabaseSync {
  try {
    return new DatabaseSync(filename, { timeout: 3000 })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (!/timeout|option|argument/i.test(message)) throw error
    return new DatabaseSync(filename)
  }
}

class StatementAdapter implements SqliteStatement {
  constructor(private readonly statement: StatementSync) {
    this.statement.setReturnArrays(true)
  }

  run(...params: unknown[]): RunResult {
    const info = this.statement.run(...params.map(normalizeParam))
    return {
      changes: Number(info.changes ?? 0),
      lastInsertRowid: Number(info.lastInsertRowid ?? 0),
    }
  }

  get(...params: unknown[]): Record<string, unknown> | undefined {
    const row = this.arrayGet(...params)
    return row ? this.toObject(row) : undefined
  }

  all(...params: unknown[]): Record<string, unknown>[] {
    return this.arrayAll(...params).map((row) => this.toObject(row))
  }

  raw(): RawStatement {
    return {
      get: (...params: unknown[]) => this.arrayGet(...params),
      all: (...params: unknown[]) => this.arrayAll(...params),
    }
  }

  private arrayGet(...params: unknown[]): unknown[] | undefined {
    const row = this.statement.get(...params.map(normalizeParam))
    return row as unknown[] | undefined
  }

  private arrayAll(...params: unknown[]): unknown[][] {
    return this.statement.all(...params.map(normalizeParam)) as unknown as unknown[][]
  }

  private toObject(values: unknown[]): Record<string, unknown> {
    const columns = this.statement.columns()
    const row: Record<string, unknown> = {}
    columns.forEach((column, index) => {
      row[column.name] = values[index]
    })
    return row
  }
}

export function openSqlite(filename: string): SqliteDatabase {
  if (filename !== ':memory:') {
    mkdirSync(path.dirname(filename), { recursive: true })
  }

  const raw = openRaw(filename)
  raw.function('cjk_fold', { deterministic: true }, (value) => {
    return foldCjk(typeof value === 'string' ? value : '')
  })
  raw.exec('PRAGMA foreign_keys = ON')
  if (filename !== ':memory:') {
    raw.exec('PRAGMA journal_mode = WAL')
  }
  raw.exec('PRAGMA busy_timeout = 3000')

  return {
    prepare(sql: string) {
      return new StatementAdapter(raw.prepare(sql))
    },
    exec(sql: string) {
      raw.exec(sql)
    },
    transaction<T>(fn: (...args: unknown[]) => T) {
      const run =
        (mode: 'DEFERRED' | 'IMMEDIATE' | 'EXCLUSIVE') =>
        (...args: unknown[]): T => {
          raw.exec(`BEGIN ${mode}`)
          try {
            const result = fn(...args)
            raw.exec('COMMIT')
            return result
          } catch (error) {
            raw.exec('ROLLBACK')
            throw error
          }
        }
      const deferred = run('DEFERRED')
      return Object.assign((...args: unknown[]) => deferred(...args), {
        deferred,
        immediate: run('IMMEDIATE'),
        exclusive: run('EXCLUSIVE'),
      })
    },
    close() {
      raw.close()
    },
  }
}
