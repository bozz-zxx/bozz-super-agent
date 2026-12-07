import { secretStorageKey, type SecretSettingKey } from '@shared/constants/settings'
import type { SettingsRepository } from '../database/repositories/settings.repository'

export class EncryptionUnavailableError extends Error {
  constructor() {
    super('当前系统没有可用的安全存储，已拒绝保存密钥')
    this.name = 'EncryptionUnavailableError'
  }
}

export interface Cipher {
  isAvailable(): Promise<boolean>
  encrypt(plain: string): Promise<Uint8Array>
  decrypt(payload: Uint8Array): Promise<string>
}

export class SecretStore {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly cipher: Cipher,
  ) {}

  async set(key: SecretSettingKey, value: string): Promise<void> {
    if (!(await this.cipher.isAvailable())) throw new EncryptionUnavailableError()
    const payload = Buffer.from(await this.cipher.encrypt(value))
    if (payload.toString('utf8') === value) {
      throw new Error('密钥保护失败')
    }
    await this.settings.set(secretStorageKey(key), payload.toString('base64'))
  }

  async has(key: SecretSettingKey): Promise<boolean> {
    return (await this.settings.get(secretStorageKey(key))) !== null
  }

  async get(key: SecretSettingKey): Promise<string | null> {
    const stored = await this.settings.get(secretStorageKey(key))
    if (!stored) return null
    if (!(await this.cipher.isAvailable())) throw new EncryptionUnavailableError()
    return this.cipher.decrypt(Buffer.from(stored, 'base64'))
  }

  async clear(key: SecretSettingKey): Promise<void> {
    await this.settings.delete(secretStorageKey(key))
  }
}
