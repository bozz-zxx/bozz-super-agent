import {
  PUBLIC_SETTING_KEYS,
  THEMES,
  type PublicSettingKey,
} from '../constants/settings'

export class SettingValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SettingValidationError'
  }
}

function assertHttpUrl(value: string, label: string): string {
  let parsed: URL
  try {
    parsed = new URL(value)
  } catch {
    throw new SettingValidationError(`${label}需要是 http 或 https 地址`)
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SettingValidationError(`${label}只允许 http 或 https`)
  }
  return parsed.toString()
}

function assertModelName(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new SettingValidationError(`请填写${label}`)
  }
  if (trimmed.length > 200) {
    throw new SettingValidationError(`${label}不能超过 200 个字符`)
  }
  return trimmed
}

export function normalizePublicSetting(key: PublicSettingKey, value: string): string {
  switch (key) {
    case 'llm.baseUrl':
      return assertHttpUrl(value.trim(), 'LLM Base URL')
    case 'llm.embeddingBaseUrl': {
      const trimmed = value.trim()
      if (!trimmed) return ''
      return assertHttpUrl(trimmed, 'Embedding Base URL')
    }
    case 'llm.model':
      return assertModelName(value, 'Chat Model')
    case 'llm.embeddingModel':
      return assertModelName(value, 'Embedding Model')
    case 'agent.defaultId': {
      const trimmed = value.trim()
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(trimmed)) {
        throw new SettingValidationError('默认 Agent ID 只允许字母、数字、下划线和连字符')
      }
      return trimmed
    }
    case 'agent.maxConcurrentSessions': {
      if (!/^\d+$/.test(value.trim())) {
        throw new SettingValidationError('最大并发 Session 必须是整数')
      }
      const parsed = Number(value.trim())
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 32) {
        throw new SettingValidationError('最大并发 Session 必须在 1 到 32 之间')
      }
      return String(parsed)
    }
    case 'ui.theme': {
      const trimmed = value.trim()
      if (!THEMES.includes(trimmed as (typeof THEMES)[number])) {
        throw new SettingValidationError('主题只允许 light、dark 或 system')
      }
      return trimmed
    }
    default: {
      const unreachable: never = key
      throw new SettingValidationError(`未知配置项 ${String(unreachable)}`)
    }
  }
}

export function isPublicSettingKey(key: string): key is PublicSettingKey {
  return (PUBLIC_SETTING_KEYS as readonly string[]).includes(key)
}
