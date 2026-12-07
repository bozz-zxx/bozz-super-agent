import { spawn, type ChildProcess } from 'node:child_process'

export type ClaudePrintResult = {
  reply: string
  sessionId: string | null
}

let active: ChildProcess | null = null

export function stopClaudePrint(): void {
  const child = active
  active = null
  const pid = child?.pid
  if (!pid) return
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(pid), '/t', '/f'], {
      windowsHide: true,
      stdio: 'ignore',
      shell: false,
    })
    return
  }
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    child?.kill('SIGTERM')
  }
}

export type ClaudeImage = {
  mediaType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
  dataBase64: string
}

export function buildClaudeUserLine(text: string, images: ClaudeImage[] = []): string {
  const content: unknown[] = [{ type: 'text', text }]
  for (const image of images) {
    content.push({
      type: 'image',
      source: { type: 'base64', media_type: image.mediaType, data: image.dataBase64 },
    })
  }
  return JSON.stringify({ type: 'user', message: { role: 'user', content } })
}

export async function runClaudePrint(
  cliPath: string,
  prompt: string,
  cwd: string,
  images: ClaudeImage[] = [],
): Promise<ClaudePrintResult> {
  if (active) throw new Error('Claude Code 正在执行')
  if (images.length === 0) {
    const output = await collect(cliPath, ['-p', '--output-format', 'json', '--permission-prompts', 'none', '--', prompt], cwd)
    return parseClaudePrint(output.stdout, output.stderr, output.code)
  }
  const output = await collect(
    cliPath,
    ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--permission-prompts', 'none'],
    cwd,
    `${buildClaudeUserLine(prompt, images)}\n`,
  )
  return parseClaudeStream(output.stdout, output.stderr, output.code)
}

export function parseClaudeStream(stdout: string, stderr: string, code: number | null): ClaudePrintResult {
  let found: { reply: string; sessionId: string | null; isError: boolean } | null = null
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('{')) continue
    try {
      const data = JSON.parse(trimmed) as { type?: unknown; result?: unknown; session_id?: unknown; is_error?: unknown }
      if (data.type !== 'result') continue
      found = {
        reply: typeof data.result === 'string' ? data.result : '',
        sessionId: typeof data.session_id === 'string' ? data.session_id : null,
        isError: data.is_error === true,
      }
    } catch {
      continue
    }
  }
  if (!found) throw new Error(stderr.trim() || 'Claude Code 没有返回结果')
  if (found.isError || code !== 0) throw new Error(found.reply || stderr.trim() || 'Claude Code 执行失败')
  return { reply: found.reply, sessionId: found.sessionId }
}

export function parseClaudePrint(stdout: string, stderr: string, code: number | null): ClaudePrintResult {
  const body = stdout.trim()
  const parsed = parseResultJson(body)
  if (parsed) {
    if (parsed.isError || code !== 0) {
      throw new Error(parsed.reply || stderr.trim() || 'Claude Code 执行失败')
    }
    return { reply: parsed.reply, sessionId: parsed.sessionId }
  }
  if (code !== 0) {
    throw new Error(stderr.trim() || body || 'Claude Code 执行失败')
  }
  return { reply: body, sessionId: null }
}

function parseResultJson(body: string): { reply: string; sessionId: string | null; isError: boolean } | null {
  const start = body.lastIndexOf('\n{')
  const jsonText = body.startsWith('{') ? body : start >= 0 ? body.slice(start + 1) : ''
  if (!jsonText) return null
  try {
    const data = JSON.parse(jsonText) as {
      result?: unknown
      session_id?: unknown
      is_error?: unknown
    }
    const reply = typeof data.result === 'string' ? data.result : ''
    return {
      reply,
      sessionId: typeof data.session_id === 'string' ? data.session_id : null,
      isError: data.is_error === true,
    }
  } catch {
    return null
  }
}

function collect(
  cliPath: string,
  args: string[],
  cwd: string,
  stdin?: string,
): Promise<{ stdout: string; stderr: string; code: number | null }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cliPath, args, {
      cwd,
      shell: false,
      windowsHide: true,
      detached: process.platform !== 'win32',
      stdio: [stdin === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
    })
    if (!child.stdout || !child.stderr) {
      child.kill('SIGTERM')
      reject(new Error('无法读取 Claude Code 输出'))
      return
    }
    if (stdin !== undefined && child.stdin) {
      child.stdin.write(stdin)
      child.stdin.end()
    }
    active = child
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => {
      stopClaudePrint()
      reject(new Error('Claude Code 超时'))
    }, 120000)
    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 4_000_000) stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 20_000) stderr += chunk.toString('utf8')
    })
    child.once('error', (error) => {
      clearTimeout(timer)
      active = null
      reject(error)
    })
    child.once('close', (code) => {
      clearTimeout(timer)
      active = null
      resolve({ stdout, stderr, code })
    })
  })
}
