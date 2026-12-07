import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Agent Router',
  description: '统一入口的本地 Agent 路由',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" data-theme="system">
      <body>{children}</body>
    </html>
  )
}
