import { contextBridge, ipcRenderer } from 'electron'
import { IpcChannel } from '@shared/constants/ipc'
import type { AgentRouterBridge, IpcResult } from '@shared/types/ipc'
import {
  secretClearSchema,
  secretSetSchema,
  settingDeleteSchema,
  settingSetSchema,
  workerRunSchema,
} from '@shared/validators/ipc'

function invalid(): IpcResult<never> {
  return { ok: false, error: { code: 'INVALID_ARGUMENT', message: '参数无效' } }
}

function invoke<T>(channel: string, payload?: unknown): Promise<IpcResult<T>> {
  return ipcRenderer.invoke(channel, payload) as Promise<IpcResult<T>>
}

const api: AgentRouterBridge = {
  ping: () => invoke(IpcChannel.ping),
  dbHealth: () => invoke(IpcChannel.dbHealth),
  settings: {
    list: () => invoke(IpcChannel.settingsList),
    set: (input) => (settingSetSchema.safeParse(input).success ? invoke(IpcChannel.settingsSet, input) : Promise.resolve(invalid())),
    delete: (input) =>
      settingDeleteSchema.safeParse(input).success
        ? invoke(IpcChannel.settingsDelete, input)
        : Promise.resolve(invalid()),
  },
  secrets: {
    status: () => invoke(IpcChannel.secretsStatus),
    set: (input) =>
      secretSetSchema.safeParse(input).success ? invoke(IpcChannel.secretsSet, input) : Promise.resolve(invalid()),
    clear: (input) =>
      secretClearSchema.safeParse(input).success
        ? invoke(IpcChannel.secretsClear, input)
        : Promise.resolve(invalid()),
  },
  agents: {
    detect: () => invoke(IpcChannel.agentsDetect),
  },
  sessions: {
    list: () => invoke(IpcChannel.sessionsList),
  },
  history: {
    list: () => invoke(IpcChannel.historyList),
  },
  worker: {
    run: (input) =>
      workerRunSchema.safeParse(input).success ? invoke(IpcChannel.workerRun, input) : Promise.resolve(invalid()),
  },
}

contextBridge.exposeInMainWorld('agentRouter', api)
