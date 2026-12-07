import assert from 'node:assert/strict'
import path from 'node:path'
import { describe, it } from 'node:test'
import { resolveRendererPath } from '../src/main/protocol-path'
import { isTrustedRendererUrl } from '../src/main/security/renderer-origin'

const outDir = path.join('/tmp', 'agent-router-out')

describe('renderer path', () => {
  it('只解析应用协议内的文件', () => {
    assert.equal(resolveRendererPath(outDir, 'app://local/'), path.join(outDir, 'index.html'))
    assert.equal(
      resolveRendererPath(outDir, 'app://local/_next/static/app.js'),
      path.join(outDir, '_next', 'static', 'app.js'),
    )
    for (const requestUrl of [
      'app://local/../etc/passwd',
      'app://local/%2e%2e/secret',
      'app://local/foo/../../etc/passwd',
    ]) {
      const resolved = resolveRendererPath(outDir, requestUrl)
      assert.ok(resolved)
      assert.equal(path.relative(outDir, resolved).startsWith('..'), false)
    }
    assert.equal(resolveRendererPath(outDir, 'app://evil/index.html'), null)
    assert.equal(resolveRendererPath(outDir, 'file:///etc/passwd'), null)
    assert.equal(resolveRendererPath(outDir, 'app://local/bad\\path'), null)
  })

  it('只信任应用源和开发服务器源', () => {
    assert.equal(isTrustedRendererUrl('app://local/index.html', null), true)
    assert.equal(isTrustedRendererUrl('http://127.0.0.1:3210/settings', 'http://127.0.0.1:3210'), true)
    assert.equal(isTrustedRendererUrl('http://127.0.0.1:3210.evil.test/', 'http://127.0.0.1:3210'), false)
    assert.equal(isTrustedRendererUrl('file:///tmp/index.html', null), false)
  })
})
