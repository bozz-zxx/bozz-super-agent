import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { redact } from '../src/main/logging/redact'

describe('redact', () => {
  it('隐藏密钥字段和常见密钥文本', () => {
    const output = redact({
      apiKey: 'sk-live-secret-value',
      headers: { authorization: 'Bearer abc.def' },
      note: 'token sk-live-secret-value should vanish',
      nested: [{ password: 'hunter2' }],
    }) as {
      apiKey: string
      headers: { authorization: string }
      note: string
      nested: { password: string }[]
    }
    assert.equal(output.apiKey, '[redacted]')
    assert.equal(output.headers.authorization, '[redacted]')
    assert.equal(output.nested[0].password, '[redacted]')
    assert.equal(output.note.includes('sk-live-secret-value'), false)
  })
})
