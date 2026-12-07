import path from 'node:path'
import { APP_HOST, APP_PROTOCOL } from '@shared/constants/app'

export function resolveRendererPath(outDir: string, requestUrl: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(requestUrl)
  } catch {
    return null
  }
  if (parsed.protocol !== `${APP_PROTOCOL}:` || parsed.hostname !== APP_HOST) return null
  if (parsed.pathname.includes('\\') || parsed.pathname.includes('\0')) return null

  let pathname = parsed.pathname
  try {
    pathname = decodeURIComponent(pathname)
  } catch {
    return null
  }
  // URL 会先折叠未编码的点段。解码后仍含 .. 的路径在这里拒绝。
  if (pathname.includes('\0') || pathname.includes('\\')) return null
  if (pathname.endsWith('/')) pathname += 'index.html'

  const root = path.resolve(outDir)
  const filePath = path.resolve(root, pathname.replace(/^[/\\]+/, ''))
  const relative = path.relative(root, filePath)
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null
  return filePath
}
