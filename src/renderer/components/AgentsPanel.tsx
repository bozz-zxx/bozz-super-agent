'use client'

import { useAppStore } from '../stores/app-store'

export function AgentsPanel() {
  const agents = useAppStore((state) => state.agents)
  const error = useAppStore((state) => state.error)
  const selectWorker = useAppStore((state) => state.selectWorker)

  return (
    <div className="workspace-body">
      <h1 className="page-title">Agent</h1>
      {error ? <div className="banner danger">{error}</div> : null}
      {agents.length === 0 ? <p className="empty">没有检测到可用的 Agent</p> : null}
      <div className="agent-grid">
        {agents.map((agent) => (
          <button
            key={agent.id}
            type="button"
            className={agent.worker ? 'agent-card is-worker' : 'agent-card'}
            onClick={() => void selectWorker(agent.id)}
          >
            <h2>{agent.name}</h2>
            <p>{agent.worker ? 'Worker' : '点击设为 Worker'}</p>
            <p>{agent.version || agent.type}</p>
            <code>{agent.cliPath}</code>
          </button>
        ))}
      </div>
    </div>
  )
}
