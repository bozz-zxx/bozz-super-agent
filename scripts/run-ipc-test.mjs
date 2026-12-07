import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const userData = mkdtempSync(path.join(tmpdir(), 'agent-router-ipc-'))
const electron = path.join(root, 'node_modules', '.bin', 'electron')

const child = spawn(electron, ['.'], {
  cwd: root,
  env: {
    ...process.env,
    AGENT_ROUTER_MODE: 'test',
    AGENT_ROUTER_USER_DATA: userData,
    AGENT_ROUTER_TEST_SECRET: 'phase1-test-key',
  },
  stdio: 'inherit',
})

child.on('exit', (code) => {
  if (code === 0) {
    rmSync(userData, { recursive: true, force: true })
  } else {
    console.error(`测试数据保留在 ${userData}`)
  }
  process.exit(code ?? 1)
})
