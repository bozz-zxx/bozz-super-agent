import type { PublicSettingKey, SecretSettingKey } from '../constants/settings'

export type IpcErrorCode =
  | 'INVALID_ARGUMENT'
  | 'ENCRYPTION_UNAVAILABLE'
  | 'UNTRUSTED_SENDER'
  | 'INTERNAL'

export type IpcFailure = {
  ok: false
  error: {
    code: IpcErrorCode
    message: string
  }
}

export type IpcSuccess<T> = {
  ok: true
  data: T
}

export type IpcResult<T> = IpcSuccess<T> | IpcFailure

export type PingData = {
  name: string
  version: string
  platform: NodeJS.Platform
  versions: {
    electron: string
    chrome: string
    node: string
  }
}

export type DbHealthData = {
  path: string
  migrationId: string | null
  tables: string[]
}

export type PublicSetting = {
  key: PublicSettingKey
  value: string
  updatedAt: number
}

export type SecretStatus = Record<SecretSettingKey, boolean>

export type AgentType = 'claude_code' | 'codex' | 'opencode'

export type AvailableAgent = {
  id: string
  name: string
  type: AgentType
  cliPath: string
  version: string | null
  worker: boolean
}

export type WorkerRunResult = {
  reply: string
  sessionId: string
  agentName: string
}

export type ChatMessage = {
  role: 'user' | 'assistant'
  text: string
  images?: string[]
}

export type SessionListItem = {
  id: string
  title: string
  summary: string
  status: string
  agentName: string
  lastActiveAt: number | null
}

export interface AgentRouterBridge {
  ping(): Promise<IpcResult<PingData>>
  dbHealth(): Promise<IpcResult<DbHealthData>>
  settings: {
    list(): Promise<IpcResult<PublicSetting[]>>
    set(input: {
      key: PublicSettingKey
      value: string
    }): Promise<IpcResult<{ key: PublicSettingKey; value: string }>>
    delete(input: { key: PublicSettingKey }): Promise<IpcResult<{ key: PublicSettingKey }>>
  }
  secrets: {
    status(): Promise<IpcResult<SecretStatus>>
    set(input: {
      key: SecretSettingKey
      value: string
    }): Promise<IpcResult<{ key: SecretSettingKey; configured: true }>>
    clear(input: {
      key: SecretSettingKey
    }): Promise<IpcResult<{ key: SecretSettingKey; configured: false }>>
  }
  agents: {
    detect(): Promise<IpcResult<AvailableAgent[]>>
  }
  sessions: {
    list(): Promise<IpcResult<SessionListItem[]>>
  }
  history: {
    list(): Promise<IpcResult<ChatMessage[]>>
  }
  worker: {
    run(input: {
      text: string
      images?: { mediaType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'; dataBase64: string }[]
    }): Promise<IpcResult<WorkerRunResult>>
  }
}
