import { spawn } from 'node:child_process'
import type { AgentType } from '@shared/types/ipc'
import { findExecutable } from './locate'

const CANDIDATES: { type: AgentType; command: string; name: string }[] = [
  { type: 'claude_code', command: 'claude', name: 'Claude Code' },
  { type: 'codex', command: 'codex', name: 'Codex' },
  { type: 'opencode', command: 'opencode', name: 'OpenCode' },
]

export type AvailableAgent = {
  type: AgentType
  name: string
  cliPath: string
  version: string | null
}

export async function detectAvailableAgents(): Promise<AvailableAgent[]> {
  const found = await Promise.all(CANDIDATES.map(detectOne))
  return found.filter((item): item is AvailableAgent => item !== null)
}

async function detectOne(
  candidate: (typeof CANDIDATES)[number],
): Promise<AvailableAgent | null> {
  const cliPath = findExecutable(candidate.command)
  if (!cliPath) return null
  return {
    type: candidate.type,
    name: candidate.name,
    cliPath,
    version: await readVersion(cliPath),
  }
}

function readVersion(command: string): Promise<string | null> {
  return new Promise((resolve) => {
    const child = spawn(command, ['--version'], {
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let output = ''
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      resolve(firstLine(output))
    }, 5000)
    const append = (chunk: Buffer) => {
      if (output.length < 500) output += chunk.toString('utf8')
    }
    child.stdout.on('data', append)
    child.stderr.on('data', append)
    child.once('error', () => {
      clearTimeout(timer)
      resolve(null)
    })
    child.once('close', () => {
      clearTimeout(timer)
      resolve(firstLine(output))
    })
  })
}

function firstLine(output: string): string | null {
  const line = output
    .split('\n')
    .map((item) => item.trim())
    .find(Boolean)
  return line ?? null
}
