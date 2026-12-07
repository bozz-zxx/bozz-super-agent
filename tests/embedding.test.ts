import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  cosineSimilarity,
  deserializeEmbedding,
  serializeEmbedding,
} from '../src/main/database/embedding'

describe('embedding', () => {
  it('序列化并还原向量', () => {
    const vector = [0.25, -1, 3]
    assert.deepEqual(deserializeEmbedding(serializeEmbedding(vector)), vector)
  })

  it('拒绝空向量、非法数字和超长向量', () => {
    assert.throws(() => serializeEmbedding([]))
    assert.throws(() => serializeEmbedding([Number.NaN]))
    assert.throws(() => serializeEmbedding([Number.POSITIVE_INFINITY]))
    assert.throws(() => deserializeEmbedding('{"a":1}'))
    assert.throws(() => deserializeEmbedding('[1, null]'))
  })

  it('计算余弦相似度', () => {
    assert.equal(cosineSimilarity([1, 0], [1, 0]), 1)
    assert.ok(Math.abs(cosineSimilarity([1, 0], [0, 1])) < 1e-12)
    assert.equal(cosineSimilarity([0, 0], [1, 0]), 0)
    assert.throws(() => cosineSimilarity([1], [1, 0]))
  })
})
