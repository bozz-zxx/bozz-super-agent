import { redact } from './redact'

export type Logger = {
  info: (message: string, meta?: unknown) => void
  error: (message: string, meta?: unknown) => void
}

function write(level: 'info' | 'error', scope: string, message: string, meta?: unknown): void {
  const line = `[agent-router] ${scope}: ${message}`
  if (meta === undefined) {
    console[level](line)
    return
  }
  console[level](line, redact(meta))
}

export function createLogger(scope: string): Logger {
  return {
    info(message, meta) {
      write('info', scope, message, meta)
    },
    error(message, meta) {
      write('error', scope, message, meta)
    },
  }
}
