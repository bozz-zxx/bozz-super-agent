import { app, type BrowserWindow } from 'electron'
import { secretStorageKey } from '@shared/constants/settings'
import type { AppDatabase } from './database/database'
import { closeAppDatabase } from './database/database'

const REQUIRED_TABLES = [
  'agents',
  'agent_sessions',
  'conversation_summaries',
  'conversations',
  'settings',
  'session_search',
  'summary_search',
]

export async function runRendererSmokeTest(win: BrowserWindow, db: AppDatabase): Promise<void> {
  const secret = process.env.AGENT_ROUTER_TEST_SECRET ?? 'phase1-test-key'
  const timer = setTimeout(() => finish(1, '等待页面超时'), 20000)

  win.webContents.on('did-fail-load', (_event, code, description, url) => {
    finish(1, `页面加载失败 ${code} ${description} ${url}`)
  })
  win.webContents.on('console-message', (event) => {
    if (event.level === 'warning' || event.level === 'error') {
      console.error(`RENDERER ${event.message}`)
    }
  })

  try {
    await waitForText(win, 'superAgent')
    const result = (await win.webContents.executeJavaScript(smokeScript(secret), true)) as SmokeResult
    assertSmoke(result, secret)
    const stored = await db.settings.get(secretStorageKey('llm.apiKey'))
    if (result.secret.ok) {
      if (!stored || stored.includes(secret)) {
        throw new Error('密钥以明文写入了数据库')
      }
    } else if (result.secret.error.code !== 'ENCRYPTION_UNAVAILABLE') {
      throw new Error(`密钥保存返回了意外错误: ${result.secret.error.code}`)
    } else if (stored) {
      throw new Error('安全存储不可用时仍然写入了密钥')
    }
    clearTimeout(timer)
    console.log(
      'IPC_TEST_OK',
      JSON.stringify({
        platform: result.ping.data.platform,
        tables: result.health.data.tables,
        secretConfigured: result.secret.ok,
      }),
    )
    closeAppDatabase()
    app.exit(0)
  } catch (error) {
    clearTimeout(timer)
    finish(1, error instanceof Error ? error.message : 'unknown')
  }

  function finish(code: number, message: string): void {
    console.error('IPC_TEST_FAIL', message)
    closeAppDatabase()
    app.exit(code)
  }
}

async function waitForText(win: BrowserWindow, expected: string): Promise<void> {
  const started = Date.now()
  let last = ''
  while (Date.now() - started < 15000) {
    last = await win.webContents.executeJavaScript(
      'document.body ? document.body.innerText : ""',
    )
    if (last.includes(expected)) return
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`页面未出现预期文本。当前内容: ${last.slice(0, 400)}`)
}

type SmokeResult = {
  sandbox: { requireMissing: boolean; processMissing: boolean }
  ping: { ok: true; data: { platform: string } }
  health: { ok: true; data: { tables: string[] } }
  invalid: { ok: boolean }
  saved: { ok: true; data: { value: string } }
  listed: { ok: true; data: { key: string; value: string }[] }
  secret: { ok: true } | { ok: false; error: { code: string } }
  status: { ok: true; data: { 'llm.apiKey': boolean } }
}

function assertSmoke(result: SmokeResult, secret: string): void {
  if (!result.sandbox.requireMissing || !result.sandbox.processMissing) {
    throw new Error('渲染进程仍可访问 Node.js')
  }
  if (!result.ping.ok || !result.health.ok || !result.saved.ok || !result.listed.ok || !result.status.ok) {
    throw new Error('IPC 返回失败')
  }
  if (result.invalid.ok) throw new Error('非法参数没有被拒绝')
  if (result.saved.data.value !== 'dark') throw new Error('设置写入结果不正确')
  const theme = result.listed.data.find((item) => item.key === 'ui.theme')
  if (!theme || theme.value !== 'dark') throw new Error('设置读回结果不正确')
  if (JSON.stringify(result.listed.data).includes(secret)) {
    throw new Error('公开配置列表包含密钥')
  }
  for (const table of REQUIRED_TABLES) {
    if (!result.health.data.tables.includes(table)) {
      throw new Error(`缺少数据表 ${table}`)
    }
  }
  if (result.secret.ok && !result.status.data['llm.apiKey']) {
    throw new Error('密钥状态未更新')
  }
}

function smokeScript(secret: string): string {
  return `(async () => {
    const bridge = window.agentRouter
    const sandbox = {
      requireMissing: typeof require === 'undefined',
      processMissing: typeof process === 'undefined',
    }
    const ping = await bridge.ping()
    const health = await bridge.dbHealth()
    const invalid = await bridge.settings.set({ key: 'nope', value: 'x' })
    const saved = await bridge.settings.set({ key: 'ui.theme', value: 'dark' })
    const listed = await bridge.settings.list()
    const secret = await bridge.secrets.set({ key: 'llm.apiKey', value: ${JSON.stringify(secret)} })
    const status = await bridge.secrets.status()
    return { sandbox, ping, health, invalid, saved, listed, secret, status }
  })()`
}
