import type { IpcErrorCode, IpcFailure, IpcResult } from '@shared/types/ipc'

export function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data }
}

export function fail(code: IpcErrorCode, message: string): IpcFailure {
  return { ok: false, error: { code, message } }
}
