const MAX_DIMENSIONS = 8192

export function serializeEmbedding(vector: number[]): string {
  if (!Array.isArray(vector) || vector.length === 0) {
    throw new Error('向量不能为空')
  }
  if (vector.length > MAX_DIMENSIONS) {
    throw new Error(`向量维度不能超过 ${MAX_DIMENSIONS}`)
  }
  const normalized = vector.map((value, index) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`向量第 ${index} 维不是有限数字`)
    }
    return value
  })
  return JSON.stringify(normalized)
}

export function deserializeEmbedding(raw: string | null | undefined): number[] | null {
  if (raw == null || raw === '') return null
  const parsed: unknown = JSON.parse(raw)
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > MAX_DIMENSIONS) {
    throw new Error('向量数据无效')
  }
  return parsed.map((value, index) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`向量第 ${index} 维不是有限数字`)
    }
    return value
  })
}

export function cosineSimilarity(left: number[], right: number[]): number {
  if (left.length === 0 || left.length !== right.length) {
    throw new Error('向量维度不一致')
  }
  let dot = 0
  let leftNorm = 0
  let rightNorm = 0
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index] * right[index]
    leftNorm += left[index] * left[index]
    rightNorm += right[index] * right[index]
  }
  if (leftNorm === 0 || rightNorm === 0) return 0
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm))
}
