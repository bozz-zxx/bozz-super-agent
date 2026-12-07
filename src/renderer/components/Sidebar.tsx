'use client'

import { Bot, Settings } from 'lucide-react'
import { useAppStore } from '../stores/app-store'

export function Sidebar() {
  const section = useAppStore((state) => state.section)
  const selectedSessionId = useAppStore((state) => state.selectedSessionId)
  const sessions = useAppStore((state) => state.sessions)
  const setSection = useAppStore((state) => state.setSection)
  const selectSession = useAppStore((state) => state.selectSession)

  return (
    <aside className="sidebar">
      <div className="brand">
        <strong>Agent Router</strong>
      </div>
      <nav className="nav">
        <button
          type="button"
          aria-current={section === 'chat' && !selectedSessionId ? 'page' : undefined}
          onClick={() => setSection('chat')}
        >
          superAgent
        </button>
      </nav>
      <div className="session-list">
        {sessions.map((session) => (
          <button
            key={session.id}
            type="button"
            title={session.title}
            aria-current={selectedSessionId === session.id ? 'page' : undefined}
            onClick={() => selectSession(session.id)}
          >
            {session.title}
          </button>
        ))}
      </div>
      <nav className="nav nav-bottom">
        <button
          type="button"
          aria-current={section === 'agents' ? 'page' : undefined}
          onClick={() => setSection('agents')}
        >
          <Bot size={16} />
          Agent 管理
        </button>
        <button
          type="button"
          aria-current={section === 'settings' ? 'page' : undefined}
          onClick={() => setSection('settings')}
        >
          <Settings size={16} />
          设置
        </button>
      </nav>
    </aside>
  )
}
