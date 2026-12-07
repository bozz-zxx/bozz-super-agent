import type { SqliteDatabase } from './sqlite'

const RUNNING_DETAIL = '应用退出时该 Session 仍在执行，已标记为错误。'
const WAITING_DETAIL = '应用重启后内存队列已清空，Session 恢复为空闲。'

export function recoverStaleSessions(
  db: SqliteDatabase,
  now = Date.now(),
): { running: number; waiting: number } {
  const running = db
    .prepare(
      `UPDATE agent_sessions
       SET status = 'error', status_detail = ?, updated_at = ?
       WHERE status = 'running'`,
    )
    .run(RUNNING_DETAIL, now)
  const waiting = db
    .prepare(
      `UPDATE agent_sessions
       SET status = 'idle', status_detail = ?, updated_at = ?
       WHERE status = 'waiting'`,
    )
    .run(WAITING_DETAIL, now)
  return { running: running.changes, waiting: waiting.changes }
}
