import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { app, protocol, type BrowserWindow } from 'electron'
import { APP_HOST, APP_PROTOCOL, DEV_SERVER_URL } from '@shared/constants/app'
import { resolveRendererPath } from './protocol-path'

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
}

export function registerAppProtocolScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_PROTOCOL,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
      },
    },
  ])
}

export function rendererOutDir(): string {
  return path.join(app.getAppPath(), 'src', 'renderer', 'out')
}

export function attachAppProtocol(): void {
  protocol.handle(APP_PROTOCOL, (request) => {
    const filePath = resolveRendererPath(rendererOutDir(), request.url)
    if (!filePath || !existsSync(filePath)) {
      return new Response('Not found', { status: 404 })
    }
    const body = readFileSync(filePath)
    const contentType = MIME[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream'
    return new Response(body, {
      headers: { 'content-type': contentType },
    })
  })
}

export function devServerUrl(): string {
  return process.env.AGENT_ROUTER_DEV_URL || DEV_SERVER_URL
}

export async function loadRenderer(win: BrowserWindow, mode: 'dev' | 'prod'): Promise<void> {
  if (mode === 'dev') {
    await win.loadURL(devServerUrl())
    return
  }
  await win.loadURL(`${APP_PROTOCOL}://${APP_HOST}/`)
}
