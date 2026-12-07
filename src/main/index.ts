import { app, BrowserWindow, type IpcMainInvokeEvent } from 'electron'
import { APP_NAME } from '@shared/constants/app'
import { stopClaudePrint } from './agents/claude-print'
import { closeAppDatabase, initAppDatabase } from './database/database'
import { registerIpc } from './ipc/handlers'
import { createLogger } from './logging/logger'
import { ProcessManager } from './process/process-manager'
import { attachAppProtocol, devServerUrl, loadRenderer, registerAppProtocolScheme } from './protocol'
import { isTrustedRendererUrl } from './security/renderer-origin'
import { SafeStorageCipher } from './secrets/safe-storage-cipher'
import { SecretStore } from './secrets/secret-store'
import { runRendererSmokeTest } from './self-test'
import { createMainWindow } from './window'

const logger = createLogger('main')
const processManager = new ProcessManager()

registerAppProtocolScheme()
app.setName(APP_NAME)

const mode = resolveMode()
const testing = process.env.AGENT_ROUTER_MODE === 'test'
configureUserData(mode)

if (process.platform === 'win32') {
  app.setAppUserModelId('app.agentrouter.desktop')
}

app.on('before-quit', () => {
  stopClaudePrint()
  processManager.terminateAll()
  closeAppDatabase()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

void app.whenReady().then(async () => {
  const db = initAppDatabase(app.getPath('userData'))
  logger.info('database ready', { path: db.path })
  const secrets = new SecretStore(db.settings, new SafeStorageCipher())
  const trustedDevOrigin = mode === 'dev' ? devServerUrl() : null
  registerIpc({
    db,
    secrets,
    isTrustedSender: (event: IpcMainInvokeEvent) =>
      isTrustedRendererUrl(event.senderFrame?.url ?? '', trustedDevOrigin),
  })
  attachAppProtocol()

  const win = createMainWindow({ show: !testing, devServerUrl: trustedDevOrigin })
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      const next = createMainWindow({ show: true, devServerUrl: trustedDevOrigin })
      void loadRenderer(next, mode)
    }
  })
  try {
    await loadRenderer(win, mode)
  } catch (error) {
    logger.error('failed to load renderer', {
      message: error instanceof Error ? error.message : 'unknown',
    })
    if (testing) {
      console.error('IPC_TEST_FAIL', '页面加载失败')
      closeAppDatabase()
      app.exit(1)
    }
    return
  }
  if (testing) await runRendererSmokeTest(win, db)
})

function resolveMode(): 'dev' | 'prod' {
  const requested = process.env.AGENT_ROUTER_MODE
  if (requested === 'dev') return 'dev'
  if (requested === 'prod' || requested === 'test') return 'prod'
  return app.isPackaged ? 'prod' : 'dev'
}

function configureUserData(appMode: 'dev' | 'prod'): void {
  if (process.env.AGENT_ROUTER_USER_DATA) {
    app.setPath('userData', process.env.AGENT_ROUTER_USER_DATA)
    return
  }
  if (appMode === 'dev') {
    app.setPath('userData', `${app.getPath('appData')}/${APP_NAME}-dev`)
  }
}
