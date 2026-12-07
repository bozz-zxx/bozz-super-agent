import assert from 'node:assert/strict'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { findExecutable } from '../src/main/agents/locate'

describe('find executable', () => {
  it('在补充目录里找到可执行文件', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'agent-router-bin-'))
    const file = path.join(dir, 'claude')
    writeFileSync(file, '#!/bin/sh\necho ok\n')
    chmodSync(file, 0o755)
    assert.equal(findExecutable('claude', [dir]), file)
    assert.equal(findExecutable('codex', [dir]), null)
    rmSync(dir, { recursive: true, force: true })
  })
})
