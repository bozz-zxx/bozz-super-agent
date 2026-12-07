import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ProcessManager } from '../src/main/process/process-manager'

describe('process manager', () => {
  it('终止已跟踪的子进程', async () => {
    const manager = new ProcessManager()
    const tracked = manager.spawn('sleep', ['30'])
    assert.equal(manager.list().length, 1)
    assert.equal(tracked.command, 'sleep')
    manager.terminate(tracked.id)
    const exited = await waitUntil(() => manager.list().length === 0)
    assert.equal(exited, true)
    manager.terminateAll()
  })
})

async function waitUntil(predicate: () => boolean): Promise<boolean> {
  const started = Date.now()
  while (Date.now() - started < 3000) {
    if (predicate()) return true
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  return false
}
