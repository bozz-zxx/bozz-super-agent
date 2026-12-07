import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
  reactStrictMode: true,
  distDir: '.next',
  // Electron 使用 127.0.0.1。Next 默认只信任 localhost，会拒绝这个来源的开发资源。
  allowedDevOrigins: ['127.0.0.1'],
}

export default nextConfig
