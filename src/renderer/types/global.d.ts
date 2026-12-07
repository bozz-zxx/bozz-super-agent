import type { AgentRouterBridge } from '@shared/types/ipc'

declare global {
  interface Window {
    agentRouter?: AgentRouterBridge
  }
}

export {}
