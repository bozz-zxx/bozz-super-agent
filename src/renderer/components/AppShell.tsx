'use client'

import { useEffect } from 'react'
import { useAppStore } from '../stores/app-store'
import { AgentsPanel } from './AgentsPanel'
import { ChatPanel } from './ChatPanel'
import { SessionView } from './SessionView'
import { SettingsPanel } from './SettingsPanel'
import { Sidebar } from './Sidebar'

export function AppShell() {
  const section = useAppStore((state) => state.section)
  const selectedSessionId = useAppStore((state) => state.selectedSessionId)
  const load = useAppStore((state) => state.load)

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="shell">
      <Sidebar />
      <main className="workspace">
        {selectedSessionId ? <SessionView /> : null}
        {!selectedSessionId && section === 'chat' ? <ChatPanel /> : null}
        {!selectedSessionId && section === 'agents' ? <AgentsPanel /> : null}
        {!selectedSessionId && section === 'settings' ? <SettingsPanel /> : null}
      </main>
    </div>
  )
}
