import { eq } from 'drizzle-orm'
import { isSecretStorageKey, type PublicSettingKey } from '@shared/constants/settings'
import type { PublicSetting } from '@shared/types/ipc'
import { isPublicSettingKey } from '@shared/validators/settings'
import type { AppOrm } from '../database'
import { settings } from '../schema'

export class SettingsRepository {
  constructor(private readonly orm: AppOrm) {}

  async get(key: string): Promise<string | null> {
    const row = await this.orm.select().from(settings).where(eq(settings.key, key)).get()
    return row?.value ?? null
  }

  async set(key: string, value: string, now = Date.now()): Promise<void> {
    await this.orm
      .insert(settings)
      .values({ key, value, updatedAt: now })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value, updatedAt: now },
      })
      .run()
  }

  async delete(key: string): Promise<void> {
    await this.orm.delete(settings).where(eq(settings.key, key)).run()
  }

  async listPublic(): Promise<PublicSetting[]> {
    const rows = await this.orm.select().from(settings).all()
    return rows
      .filter((row) => isPublicSettingKey(row.key) && !isSecretStorageKey(row.key))
      .map((row) => ({
        key: row.key as PublicSettingKey,
        value: row.value,
        updatedAt: row.updatedAt,
      }))
      .sort((left, right) => left.key.localeCompare(right.key))
  }
}
