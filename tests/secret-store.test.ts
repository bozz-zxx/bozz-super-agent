import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'
import { openAppDatabase } from '../src/main/database/database'
import { EncryptionUnavailableError, SecretStore, type Cipher } from '../src/main/secrets/secret-store'

class FakeCipher implements Cipher {
  constructor(private readonly available: boolean) {}

  isAvailable(): Promise<boolean> {
    return Promise.resolve(this.available)
  }

  encrypt(plain: string): Promise<Uint8Array> {
    return Promise.resolve(Buffer.from(`enc:${plain}`))
  }

  decrypt(payload: Uint8Array): Promise<string> {
    const text = Buffer.from(payload).toString('utf8')
    if (!text.startsWith('enc:')) throw new Error('坏的密文')
    return Promise.resolve(text.slice(4))
  }
}

describe('secret store', () => {
  it('加密后保存，并且可以还原', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'agent-router-secret-'))
    const db = openAppDatabase(path.join(dir, 'app.sqlite'))
    const store = new SecretStore(db.settings, new FakeCipher(true))
    await store.set('llm.apiKey', 'local-test-key')
    const stored = await db.settings.get('secret.llm.apiKey')
    assert.ok(stored)
    assert.equal(stored?.includes('local-test-key'), false)
    assert.equal(await store.get('llm.apiKey'), 'local-test-key')
    assert.equal(await store.has('llm.apiKey'), true)
    await store.clear('llm.apiKey')
    assert.equal(await store.has('llm.apiKey'), false)
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })

  it('安全存储不可用时拒绝写入', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'agent-router-secret-'))
    const db = openAppDatabase(path.join(dir, 'app.sqlite'))
    const store = new SecretStore(db.settings, new FakeCipher(false))
    await assert.rejects(() => store.set('llm.apiKey', 'local-test-key'), EncryptionUnavailableError)
    assert.equal(await db.settings.get('secret.llm.apiKey'), null)
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
})
