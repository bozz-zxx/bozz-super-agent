import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { secretSetSchema, settingSetSchema } from '../src/shared/validators/ipc'
import { normalizePublicSetting } from '../src/shared/validators/settings'

describe('ipc validators', () => {
  it('拒绝多余字段和未知配置项', () => {
    assert.equal(settingSetSchema.safeParse({ key: 'ui.theme', value: 'dark', extra: true }).success, false)
    assert.equal(settingSetSchema.safeParse({ key: 'llm.apiKey', value: 'secret' }).success, false)
    assert.equal(secretSetSchema.safeParse({ key: 'llm.apiKey', value: '  ' }).success, false)
    assert.equal(secretSetSchema.safeParse({ key: 'llm.apiKey', value: 'local-key' }).success, true)
  })

  it('按配置项校验值', () => {
    assert.equal(normalizePublicSetting('ui.theme', 'dark'), 'dark')
    assert.equal(normalizePublicSetting('agent.maxConcurrentSessions', '04'), '4')
    assert.equal(normalizePublicSetting('llm.baseUrl', 'http://127.0.0.1:8000/v1'), 'http://127.0.0.1:8000/v1')
    assert.throws(() => normalizePublicSetting('llm.baseUrl', 'file:///tmp/model'))
    assert.throws(() => normalizePublicSetting('ui.theme', 'blue'))
    assert.throws(() => normalizePublicSetting('agent.maxConcurrentSessions', '0'))
    assert.throws(() => normalizePublicSetting('agent.defaultId', '../claude'))
  })
})
