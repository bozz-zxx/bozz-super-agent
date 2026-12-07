'use client'

import type { PublicSettingKey, SecretSettingKey } from '@shared/constants/settings'
import type { AvailableAgent, ChatMessage, PublicSetting, SecretStatus, SessionListItem } from '@shared/types/ipc'
import { create } from 'zustand'
import { bridge, unwrap } from '../lib/ipc'

export type Section = 'chat' | 'agents' | 'settings'

type AppState = {
  section: Section
  selectedSessionId: string | null
  agents: AvailableAgent[]
  sessions: SessionListItem[]
  history: ChatMessage[]
  settings: PublicSetting[]
  secretStatus: SecretStatus | null
  error: string | null
  setSection: (section: Section) => void
  selectSession: (id: string) => void
  selectWorker: (id: string) => Promise<void>
  load: () => Promise<void>
  saveSetting: (key: PublicSettingKey, value: string) => Promise<void>
  deleteSetting: (key: PublicSettingKey) => Promise<void>
  saveSecret: (key: SecretSettingKey, value: string) => Promise<void>
  clearSecret: (key: SecretSettingKey) => Promise<void>
}

export const useAppStore = create<AppState>((set, get) => ({
  section: 'chat',
  selectedSessionId: null,
  agents: [],
  sessions: [],
  history: [],
  settings: [],
  secretStatus: null,
  error: null,
  setSection: (section) => set({ section, selectedSessionId: null }),
  selectSession: (id) => set({ selectedSessionId: id, section: 'chat' }),
  selectWorker: async (id) => {
    await unwrap(await bridge().settings.set({ key: 'agent.defaultId', value: id }))
    await get().load()
  },
  load: async () => {
    try {
      const api = bridge()
      const [settings, secretStatus, agents, sessions, history] = await Promise.all([
        unwrap(await api.settings.list()),
        unwrap(await api.secrets.status()),
        unwrap(await api.agents.detect()),
        unwrap(await api.sessions.list()),
        unwrap(await api.history.list()),
      ])
      const theme = settings.find((item) => item.key === 'ui.theme')?.value ?? 'system'
      document.documentElement.dataset.theme = theme
      set({ settings, secretStatus, agents, sessions, history, error: null })
    } catch (error) {
      set({ error: error instanceof Error ? error.message : '连接失败' })
    }
  },
  saveSetting: async (key, value) => {
    const saved = await unwrap(await bridge().settings.set({ key, value }))
    if (key === 'ui.theme') document.documentElement.dataset.theme = saved.value
    await get().load()
  },
  deleteSetting: async (key) => {
    await unwrap(await bridge().settings.delete({ key }))
    await get().load()
  },
  saveSecret: async (key, value) => {
    await unwrap(await bridge().secrets.set({ key, value }))
    await get().load()
  },
  clearSecret: async (key) => {
    await unwrap(await bridge().secrets.clear({ key }))
    await get().load()
  },
}))
