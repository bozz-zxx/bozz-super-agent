import { safeStorage } from 'electron'
import type { Cipher } from './secret-store'

export class SafeStorageCipher implements Cipher {
  isAvailable(): Promise<boolean> {
    return safeStorage.isAsyncEncryptionAvailable()
  }

  async encrypt(plain: string): Promise<Uint8Array> {
    return safeStorage.encryptStringAsync(plain)
  }

  async decrypt(payload: Uint8Array): Promise<string> {
    const decrypted = await safeStorage.decryptStringAsync(Buffer.from(payload))
    return decrypted.result
  }
}
