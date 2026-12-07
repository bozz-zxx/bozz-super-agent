const CJK = /[\u3400-\u9fff]/

export function foldCjk(value: string): string {
  return value
    .replace(/([\u3400-\u9fff])/g, '$1 ')
    .replace(/[ \t\f\v]+/g, ' ')
    .trim()
}

export function toFtsQuery(query: string): string {
  const parts: string[] = []
  let word = ''
  const cjk: string[] = []

  const flushWord = () => {
    const token = word.trim()
    word = ''
    if (!token) return
    parts.push(`"${token.replaceAll('"', '')}"`)
  }

  const flushCjk = () => {
    if (cjk.length === 0) return
    parts.push(`"${cjk.join(' ')}"`)
    cjk.length = 0
  }

  for (const char of query.trim()) {
    if (CJK.test(char)) {
      flushWord()
      cjk.push(char)
      continue
    }
    if (/\s/.test(char)) {
      flushWord()
      flushCjk()
      continue
    }
    flushCjk()
    word += char
  }
  flushWord()
  flushCjk()
  return parts.join(' ')
}
