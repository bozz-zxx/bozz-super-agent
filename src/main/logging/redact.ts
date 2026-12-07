const SENSITIVE_KEY = /api[-_]?key|authorization|password|secret|token|credential/i
const SENSITIVE_TEXT = [
  /sk-[A-Za-z0-9_-]{8,}/g,
  /Bearer\s+[A-Za-z0-9._~+/-]+=*/gi,
]

const REDACTED = '[redacted]'
const MAX_DEPTH = 6

export function redactText(value: string): string {
  return SENSITIVE_TEXT.reduce((current, pattern) => current.replace(pattern, REDACTED), value)
}

export function redact(value: unknown, depth = 0, seen = new WeakSet<object>()): unknown {
  if (typeof value === 'string') return redactText(value)
  if (value == null || typeof value !== 'object') return value
  if (depth >= MAX_DEPTH) return '[max-depth]'
  if (seen.has(value)) return '[circular]'
  seen.add(value)

  if (Array.isArray(value)) {
    return value.map((item) => redact(item, depth + 1, seen))
  }

  const output: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    output[key] = SENSITIVE_KEY.test(key) ? REDACTED : redact(entry, depth + 1, seen)
  }
  return output
}
