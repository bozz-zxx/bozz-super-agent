'use client'

import { useAppStore } from '../stores/app-store'

export function SessionView() {
  const selectedSessionId = useAppStore((state) => state.selectedSessionId)
  const session = useAppStore((state) => state.sessions.find((item) => item.id === selectedSessionId))
  if (!session) return null

  return (
    <div className="workspace-body">
      <h1 className="page-title">{session.title}</h1>
      <p className="page-note">{session.agentName}</p>
      {session.summary ? <p className="session-summary">{session.summary}</p> : null}
    </div>
  )
}
