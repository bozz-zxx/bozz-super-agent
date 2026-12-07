import { spawn, type ChildProcess } from 'node:child_process'
import { randomUUID } from 'node:crypto'

export type TrackedProcess = {
  id: string
  command: string
  args: string[]
  pid: number | undefined
  exitCode: number | null
  signal: NodeJS.Signals | null
}

type SpawnOptions = {
  cwd?: string
  env?: NodeJS.ProcessEnv
}

type Entry = TrackedProcess & {
  child: ChildProcess
}

export class ProcessManager {
  private readonly entries = new Map<string, Entry>()

  spawn(command: string, args: string[], options: SpawnOptions = {}): TrackedProcess {
    if (!command.trim()) throw new Error('命令不能为空')
    if (args.some((arg) => typeof arg !== 'string')) throw new Error('参数必须是字符串')

    const id = `proc_${randomUUID()}`
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      detached: process.platform !== 'win32',
      stdio: 'ignore',
      windowsHide: true,
      shell: false,
    })

    const entry: Entry = {
      id,
      command,
      args,
      pid: child.pid,
      exitCode: null,
      signal: null,
      child,
    }
    this.entries.set(id, entry)
    child.once('exit', (code, signal) => {
      entry.exitCode = code
      entry.signal = signal
      this.entries.delete(id)
    })
    child.once('error', () => {
      this.entries.delete(id)
    })
    return this.snapshot(entry)
  }

  terminate(id: string): void {
    const entry = this.entries.get(id)
    if (!entry) return
    killTree(entry.child)
  }

  terminateAll(): void {
    for (const entry of this.entries.values()) {
      killTree(entry.child)
    }
  }

  list(): TrackedProcess[] {
    return [...this.entries.values()].map((entry) => this.snapshot(entry))
  }

  private snapshot(entry: Entry): TrackedProcess {
    return {
      id: entry.id,
      command: entry.command,
      args: [...entry.args],
      pid: entry.pid,
      exitCode: entry.exitCode,
      signal: entry.signal,
    }
  }
}

function killTree(child: ChildProcess): void {
  const pid = child.pid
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
    try {
      child.kill('SIGTERM')
    } catch {
      // 进程已经退出。
    }
  }
}
