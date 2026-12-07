import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { foldCjk, toFtsQuery } from '../src/main/database/fts'

describe('fts query', () => {
  it('把连续汉字拆开，并保留英文单词', () => {
    assert.equal(foldCjk('Next.js 缓存研究'), 'Next.js 缓 存 研 究')
    assert.equal(toFtsQuery('缓存'), '"缓 存"')
    assert.equal(toFtsQuery('cache 机制'), '"cache" "机 制"')
  })
})
