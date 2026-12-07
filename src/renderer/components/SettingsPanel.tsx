'use client'

import { FormEvent, useEffect, useState } from 'react'
import { Button } from './ui/button'
import { useAppStore } from '../stores/app-store'

export function SettingsPanel() {
  const settings = useAppStore((state) => state.settings)
  const secretStatus = useAppStore((state) => state.secretStatus)
  const error = useAppStore((state) => state.error)
  const saveSetting = useAppStore((state) => state.saveSetting)
  const deleteSetting = useAppStore((state) => state.deleteSetting)
  const saveSecret = useAppStore((state) => state.saveSecret)
  const clearSecret = useAppStore((state) => state.clearSecret)
  const [baseUrl, setBaseUrl] = useState('')
  const [model, setModel] = useState('')
  const [embeddingModel, setEmbeddingModel] = useState('')
  const [embeddingBaseUrl, setEmbeddingBaseUrl] = useState('')
  const [defaultAgentId, setDefaultAgentId] = useState('')
  const [maxSessions, setMaxSessions] = useState('4')
  const [theme, setTheme] = useState('system')
  const [apiKey, setApiKey] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const value = (key: string) => settings.find((item) => item.key === key)?.value ?? ''
    setBaseUrl(value('llm.baseUrl'))
    setModel(value('llm.model'))
    setEmbeddingModel(value('llm.embeddingModel'))
    setEmbeddingBaseUrl(value('llm.embeddingBaseUrl'))
    setDefaultAgentId(value('agent.defaultId'))
    setMaxSessions(value('agent.maxConcurrentSessions') || '4')
    setTheme(value('ui.theme') || 'system')
  }, [settings])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setMessage('')
    try {
      await saveOrDelete('llm.baseUrl', baseUrl)
      await saveOrDelete('llm.model', model)
      await saveOrDelete('llm.embeddingModel', embeddingModel)
      await saveOrDelete('llm.embeddingBaseUrl', embeddingBaseUrl)
      await saveOrDelete('agent.defaultId', defaultAgentId)
      await saveSetting('agent.maxConcurrentSessions', maxSessions)
      await saveSetting('ui.theme', theme)
      if (apiKey.trim()) {
        await saveSecret('llm.apiKey', apiKey.trim())
        setApiKey('')
      }
      setMessage('已保存')
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : '保存失败')
    }
  }

  async function saveOrDelete(
    key: 'llm.baseUrl' | 'llm.model' | 'llm.embeddingModel' | 'llm.embeddingBaseUrl' | 'agent.defaultId',
    value: string,
  ) {
    if (value.trim()) await saveSetting(key, value)
    else if (settings.some((item) => item.key === key)) await deleteSetting(key)
  }

  return (
    <div className="workspace-body">
      <h1 className="page-title">设置</h1>
      <p className="page-note">API Key 只写入系统安全存储，界面不回显。</p>
      {error ? <div className="banner danger">{error}</div> : null}
      <form className="form" onSubmit={onSubmit}>
        <label className="field">
          <span>LLM Base URL</span>
          <input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} placeholder="https://api.example.com/v1" />
        </label>
        <label className="field">
          <span>Chat Model</span>
          <input value={model} onChange={(event) => setModel(event.target.value)} />
        </label>
        <label className="field">
          <span>Embedding Model</span>
          <input value={embeddingModel} onChange={(event) => setEmbeddingModel(event.target.value)} />
        </label>
        <label className="field">
          <span>Embedding Base URL</span>
          <input value={embeddingBaseUrl} onChange={(event) => setEmbeddingBaseUrl(event.target.value)} />
        </label>
        <label className="field">
          <span>默认 Agent ID</span>
          <input value={defaultAgentId} onChange={(event) => setDefaultAgentId(event.target.value)} />
        </label>
        <label className="field">
          <span>最大并发 Session</span>
          <input value={maxSessions} onChange={(event) => setMaxSessions(event.target.value)} inputMode="numeric" />
        </label>
        <label className="field">
          <span>主题</span>
          <select value={theme} onChange={(event) => setTheme(event.target.value)}>
            <option value="system">跟随系统</option>
            <option value="light">浅色</option>
            <option value="dark">深色</option>
          </select>
        </label>
        <label className="field">
          <span>LLM API Key</span>
          <input
            type="password"
            value={apiKey}
            autoComplete="off"
            placeholder={secretStatus?.['llm.apiKey'] ? '已配置，留空则不修改' : '未配置'}
            onChange={(event) => setApiKey(event.target.value)}
          />
        </label>
        <div className="composer-row">
          <span>{message}</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => void clearSecret('llm.apiKey')}>
              清除密钥
            </Button>
            <Button type="submit">保存</Button>
          </div>
        </div>
      </form>
    </div>
  )
}
