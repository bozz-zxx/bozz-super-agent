import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildClaudeUserLine, parseClaudePrint, parseClaudeStream } from '../src/main/agents/claude-print'

describe('claude print parser', () => {
  it('读取最终回答和外部 Session ID', () => {
    const parsed = parseClaudePrint(
      JSON.stringify({ result: '收到', session_id: '11111111-1111-1111-1111-111111111111', is_error: false }),
      '',
      0,
    )
    assert.equal(parsed.reply, '收到')
    assert.equal(parsed.sessionId, '11111111-1111-1111-1111-111111111111')
  })

  it('把图片放进 stream-json 用户消息', () => {
    const line = JSON.parse(
      buildClaudeUserLine('看图', [{ mediaType: 'image/png', dataBase64: 'aaaa' }]),
    ) as {
      type: string
      message: { content: { type: string; source?: { media_type: string; data: string } }[] }
    }
    assert.equal(line.type, 'user')
    assert.equal(line.message.content[1]?.type, 'image')
    assert.equal(line.message.content[1]?.source?.media_type, 'image/png')
    assert.equal(line.message.content[1]?.source?.data, 'aaaa')
  })

  it('从流式输出里取最终结果', () => {
    const stdout = [
      JSON.stringify({ type: 'system', subtype: 'init' }),
      JSON.stringify({ type: 'result', result: '一张图', session_id: 'abc', is_error: false }),
    ].join('\n')
    const parsed = parseClaudeStream(stdout, '', 0)
    assert.equal(parsed.reply, '一张图')
    assert.equal(parsed.sessionId, 'abc')
  })

  it('失败时抛出 Claude 的错误文本', () => {
    assert.throws(
      () =>
        parseClaudePrint(
          JSON.stringify({ result: '权限不足', session_id: null, is_error: true }),
          '',
          1,
        ),
      /权限不足/,
    )
  })
})
