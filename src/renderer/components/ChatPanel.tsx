'use client'

import { ArrowUp, ImagePlus, X } from 'lucide-react'
import { KeyboardEvent, useEffect, useRef, useState } from 'react'
import { bridge, unwrap } from '../lib/ipc'
import { useAppStore } from '../stores/app-store'

type DraftImage = {
  mediaType: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'
  dataBase64: string
  previewUrl: string
}

type PendingTurn = {
  role: 'user' | 'assistant'
  text: string
  images?: string[]
}

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const
const MAX_IMAGE_BYTES = 4 * 1024 * 1024

export function ChatPanel() {
  const worker = useAppStore((state) => state.agents.find((agent) => agent.worker))
  const history = useAppStore((state) => state.history)
  const load = useAppStore((state) => state.load)
  const fileRef = useRef<HTMLInputElement>(null)
  const threadRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState('')
  const [images, setImages] = useState<DraftImage[]>([])
  const [pendingTurns, setPendingTurns] = useState<PendingTurn[]>([])
  const [pending, setPending] = useState(false)
  const [localError, setLocalError] = useState('')

  async function addFiles(files: FileList | null) {
    if (!files) return
    const next: DraftImage[] = []
    for (const file of Array.from(files)) {
      if (images.length + next.length >= 4) break
      if (!IMAGE_TYPES.includes(file.type as (typeof IMAGE_TYPES)[number])) {
        setLocalError('只支持 PNG、JPEG、GIF、WebP')
        continue
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setLocalError('单张图片不能超过 4MB')
        continue
      }
      const dataUrl = await readFile(file)
      const comma = dataUrl.indexOf(',')
      next.push({
        mediaType: file.type as DraftImage['mediaType'],
        dataBase64: dataUrl.slice(comma + 1),
        previewUrl: dataUrl,
      })
    }
    if (next.length > 0) {
      setLocalError('')
      setImages((current) => [...current, ...next].slice(0, 4))
    }
  }

  async function send() {
    const text = draft.trim()
    if ((!text && images.length === 0) || pending || !worker) return
    const outgoing = images
    setDraft('')
    setImages([])
    setPendingTurns([{ role: 'user', text, images: outgoing.map((image) => image.previewUrl) }])
    setPending(true)
    try {
      const result = await unwrap(
        await bridge().worker.run({
          text,
          images: outgoing.map((image) => ({
            mediaType: image.mediaType,
            dataBase64: image.dataBase64,
          })),
        }),
      )
      setPendingTurns((current) => [...current, { role: 'assistant', text: result.reply }])
      await load()
      setPendingTurns([])
    } catch (error) {
      setPendingTurns((current) => [
        ...current,
        { role: 'assistant', text: error instanceof Error ? error.message : '发送失败' },
      ])
    } finally {
      setPending(false)
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void send()
    }
  }

  const turns = [...history, ...pendingTurns]
  const canSend = Boolean(worker) && !pending && (draft.trim().length > 0 || images.length > 0)

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight })
  }, [turns.length, pending])

  return (
    <>
      <div className="thread" ref={threadRef}>
        {turns.map((turn, index) => (
          <div key={`${turn.role}-${index}`} className={turn.role === 'user' ? 'bubble user' : 'bubble assistant'}>
            {turn.text ? <p>{turn.text}</p> : null}
            {turn.images?.map((src) => (
              <img key={src.slice(0, 48)} src={src} alt="" />
            ))}
          </div>
        ))}
        {pending ? <div className="bubble assistant">正在发送</div> : null}
      </div>
      <form
        className="composer-wrap"
        onSubmit={(event) => {
          event.preventDefault()
          void send()
        }}
      >
        <div className="composer">
          {images.length > 0 ? (
            <div className="composer-previews">
              {images.map((image, index) => (
                <div key={`${image.previewUrl.slice(0, 32)}-${index}`} className="preview">
                  <img src={image.previewUrl} alt="" />
                  <button
                    type="button"
                    aria-label="移除图片"
                    onClick={() => setImages((current) => current.filter((_, item) => item !== index))}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <div className="composer-row">
            <button
              type="button"
              className="icon-button"
              aria-label="上传图片"
              disabled={!worker || pending}
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={18} />
            </button>
            <textarea
              value={draft}
              placeholder={worker ? `发给 ${worker.name}` : '没有可用的 Agent'}
              aria-label="任务输入"
              rows={1}
              disabled={!worker || pending}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <button type="submit" className="send-button" aria-label="发送" disabled={!canSend}>
              <ArrowUp size={18} />
            </button>
          </div>
          {localError ? <p className="composer-error">{localError}</p> : null}
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            multiple
            hidden
            onChange={(event) => {
              void addFiles(event.target.files)
              event.target.value = ''
            }}
          />
        </div>
      </form>
    </>
  )
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('图片读取失败'))
    reader.readAsDataURL(file)
  })
}
