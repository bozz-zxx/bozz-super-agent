import path from 'node:path'
import { BrowserWindow } from 'electron'
import { isTrustedRendererUrl } from './security/renderer-origin'

export function createMainWindow(options: { show: boolean; devServerUrl: string | null }): BrowserWindow {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#eef2f8',
    title: 'Agent Router',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      sandbox: true,
      webSecurity: true,
    },
  })

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    if (!isTrustedRendererUrl(url, options.devServerUrl)) {
      event.preventDefault()
    }
  })

  if (options.show) {
    win.once('ready-to-show', () => win.show())
  }
  return win
}
