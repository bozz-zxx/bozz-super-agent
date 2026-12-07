import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const shared = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  sourcemap: true,
  target: 'node22',
  external: ['electron'],
  alias: {
    '@shared': path.join(root, 'src/shared'),
  },
  logLevel: 'info',
}

await esbuild.build({
  ...shared,
  entryPoints: [path.join(root, 'src/main/index.ts')],
  outfile: path.join(root, 'dist/main/index.js'),
})

const preloadOut = path.join(root, 'dist/preload/index.js')
await esbuild.build({
  ...shared,
  entryPoints: [path.join(root, 'src/preload/index.ts')],
  outfile: preloadOut,
})

const preload = readFileSync(preloadOut, 'utf8')
const forbidden = preload.match(/require\((["'])(?!electron\1)(?![.][.]?\/)/)
if (forbidden) {
  console.error(`preload 引用了 Electron 以外的模块: ${forbidden[0]}`)
  process.exit(1)
}
if (/node:|child_process|safeStorage/.test(preload)) {
  console.error('preload 包含不允许出现在沙箱中的 API')
  process.exit(1)
}
