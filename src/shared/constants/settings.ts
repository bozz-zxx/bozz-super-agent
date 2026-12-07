export const PUBLIC_SETTING_KEYS = [
  'llm.baseUrl',
  'llm.model',
  'llm.embeddingModel',
  'llm.embeddingBaseUrl',
  'agent.defaultId',
  'agent.maxConcurrentSessions',
  'ui.theme',
] as const

export const SECRET_SETTING_KEYS = ['llm.apiKey', 'llm.embeddingApiKey'] as const

export type PublicSettingKey = (typeof PUBLIC_SETTING_KEYS)[number]
export type SecretSettingKey = (typeof SECRET_SETTING_KEYS)[number]

export const THEMES = ['light', 'dark', 'system'] as const
export type ThemeSetting = (typeof THEMES)[number]

export const SECRET_KEY_PREFIX = 'secret.'

export function secretStorageKey(key: SecretSettingKey): string {
  return `${SECRET_KEY_PREFIX}${key}`
}

export function isSecretStorageKey(key: string): boolean {
  return key.startsWith(SECRET_KEY_PREFIX)
}
