import type { IpcMainInvokeEvent } from 'electron'
import { ipcMain } from 'electron'
import { APP_NAME, APP_VERSION } from '@shared/constants/app'
import { type PublicSettingKey, type SecretSettingKey } from '@shared/constants/settings'
import { IpcChannel } from '@shared/constants/ipc'
import type { AgentType, AvailableAgent, DbHealthData, PingData, SecretStatus } from '@shared/types/ipc'
import {
  secretClearSchema,
  secretSetSchema,
  settingDeleteSchema,
  settingSetSchema,
  workerRunSchema,
} from '@shared/validators/ipc'
import { normalizePublicSetting, SettingValidationError } from '@shared/validators/settings'
import { stopClaudePrint } from '../agents/claude-print'
import { detectAvailableAgents } from '../agents/detect'
import type { AppDatabase } from '../database/database'
import { listUserTables, readMigrationId } from '../database/database'
import { CatalogRepository } from '../database/repositories/catalog.repository'
import { runWorker } from '../worker/run-worker'
import { createLogger } from '../logging/logger'
import { EncryptionUnavailableError, type SecretStore } from '../secrets/secret-store'
import { fail, ok } from './result'

const logger = createLogger('ipc')

type HandlerDeps = {
  db: AppDatabase
  secrets: SecretStore
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean
}

export function registerIpc(deps: HandlerDeps): void {
  handle(IpcChannel.ping, deps, () => ok(pingData()))
  handle(IpcChannel.dbHealth, deps, () => ok(healthData(deps.db)))
  handle(IpcChannel.settingsList, deps, async () => ok(await deps.db.settings.listPublic()))
  handle(IpcChannel.settingsSet, deps, async (payload) => {
    const parsed = settingSetSchema.safeParse(payload)
    if (!parsed.success) return fail('INVALID_ARGUMENT', '参数无效')
    try {
      const value = normalizePublicSetting(parsed.data.key, parsed.data.value)
      await deps.db.settings.set(parsed.data.key, value)
      logger.info('settings.set', { key: parsed.data.key })
      return ok({ key: parsed.data.key as PublicSettingKey, value })
    } catch (error) {
      if (error instanceof SettingValidationError) return fail('INVALID_ARGUMENT', error.message)
      throw error
    }
  })
  handle(IpcChannel.settingsDelete, deps, async (payload) => {
    const parsed = settingDeleteSchema.safeParse(payload)
    if (!parsed.success) return fail('INVALID_ARGUMENT', '参数无效')
    await deps.db.settings.delete(parsed.data.key)
    logger.info('settings.delete', { key: parsed.data.key })
    return ok({ key: parsed.data.key })
  })
  handle(IpcChannel.secretsStatus, deps, async () => ok(await secretStatus(deps.secrets)))
  handle(IpcChannel.secretsSet, deps, async (payload) => {
    const parsed = secretSetSchema.safeParse(payload)
    if (!parsed.success) return fail('INVALID_ARGUMENT', '参数无效')
    try {
      await deps.secrets.set(parsed.data.key, parsed.data.value)
      logger.info('secrets.set', { key: parsed.data.key })
      return ok({ key: parsed.data.key as SecretSettingKey, configured: true as const })
    } catch (error) {
      if (error instanceof EncryptionUnavailableError) {
        return fail('ENCRYPTION_UNAVAILABLE', error.message)
      }
      throw error
    }
  })
  handle(IpcChannel.secretsClear, deps, async (payload) => {
    const parsed = secretClearSchema.safeParse(payload)
    if (!parsed.success) return fail('INVALID_ARGUMENT', '参数无效')
    await deps.secrets.clear(parsed.data.key)
    logger.info('secrets.clear', { key: parsed.data.key })
    return ok({ key: parsed.data.key as SecretSettingKey, configured: false as const })
  })
  handle(IpcChannel.agentsDetect, deps, async () => ok(await syncAvailableAgents(deps.db)))
  handle(IpcChannel.sessionsList, deps, async () => ok(await new CatalogRepository(deps.db.orm).listSessions()))
  handle(IpcChannel.historyList, deps, async () => ok(await new CatalogRepository(deps.db.orm).listHistory()))
  handle(IpcChannel.workerRun, deps, async (payload) => {
    const parsed = workerRunSchema.safeParse(payload)
    if (!parsed.success) return fail('INVALID_ARGUMENT', '参数无效')
    try {
      return ok(await runWorker(deps.db, parsed.data.text, parsed.data.images ?? []))
    } catch (error) {
      const message = error instanceof Error ? error.message : '执行失败'
      logger.error('worker.run failed', { message })
      return fail('INTERNAL', message.slice(0, 500))
    }
  })
}

const TRACKED_TYPES: AgentType[] = ['claude_code', 'codex', 'opencode']

async function syncAvailableAgents(db: AppDatabase): Promise<AvailableAgent[]> {
  const catalog = new CatalogRepository(db.orm)
  const found = await detectAvailableAgents()
  const foundTypes = new Set(found.map((item) => item.type))
  const saved = await Promise.all(
    found.map(async (item) => ({
      ...item,
      id: await catalog.saveAvailableAgent(item),
    })),
  )
  await Promise.all(
    TRACKED_TYPES.filter((type) => !foundTypes.has(type)).map((type) => catalog.markMissing(type)),
  )
  const current = await db.settings.get('agent.defaultId')
  const ids = new Set(saved.map((item) => item.id))
  const preferred = saved.find((item) => item.type === 'claude_code') ?? saved[0]
  const workerId = current && ids.has(current) ? current : preferred?.id ?? null
  if (workerId && workerId !== current) await db.settings.set('agent.defaultId', workerId)
  logger.info('agents.detect', { available: saved.map((item) => item.type), workerId })
  return saved.map((item) => ({ ...item, worker: item.id === workerId }))
}

function handle(
  channel: string,
  deps: HandlerDeps,
  fn: (payload: unknown) => unknown | Promise<unknown>,
): void {
  ipcMain.handle(channel, async (event, payload: unknown) => {
    if (!deps.isTrustedSender(event)) {
      logger.error('rejected untrusted ipc sender', { channel })
      return fail('UNTRUSTED_SENDER', '拒绝未授权的调用')
    }
    try {
      return await fn(payload)
    } catch (error) {
      logger.error('ipc handler failed', {
        channel,
        message: error instanceof Error ? error.message : 'unknown',
      })
      return fail('INTERNAL', '操作失败')
    }
  })
}

function pingData(): PingData {
  return {
    name: APP_NAME,
    version: APP_VERSION,
    platform: process.platform,
    versions: {
      electron: process.versions.electron ?? '',
      chrome: process.versions.chrome ?? '',
      node: process.versions.node ?? '',
    },
  }
}

function healthData(db: AppDatabase): DbHealthData {
  return {
    path: db.path,
    migrationId: readMigrationId(db),
    tables: listUserTables(db),
  }
}

async function secretStatus(secrets: SecretStore): Promise<SecretStatus> {
  return {
    'llm.apiKey': await secrets.has('llm.apiKey'),
    'llm.embeddingApiKey': await secrets.has('llm.embeddingApiKey'),
  }
}
