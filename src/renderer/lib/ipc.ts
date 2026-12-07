import type { IpcResult } from '@shared/types/ipc'

export function bridge() {
  if (!window.agentRouter) {
    throw new Error('请在桌面应用中打开')
  }
  return window.agentRouter
}

export async function unwrap<T>(result: IpcResult<T>): Promise<T> {
  if (!result.ok) throw new Error(result.error.message)
  return result.data
}
