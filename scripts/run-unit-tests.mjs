import { readdirSync } from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as esbuild from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const entryPoints = readdirSync(path.join(root, 'tests'))
  .filter((name) => name.endsWith('.test.ts'))
  .map((name) => path.join(root, 'tests', name))

await esbuild.build({
  entryPoints,
  outdir: path.join(root, 'dist-tests'),
  bundle: true,
  platform: 'node',
  format: 'cjs',
  sourcemap: 'inline',
  target: 'node22',
  packages: 'external',
  alias: {
    '@shared': path.join(root, 'src/shared'),
  },
  logLevel: 'warning',
})

const child = spawn(
  process.execPath,
  ['--experimental-sqlite', '--test', ...entryPoints.map((file) => path.join(root, 'dist-tests', path.basename(file).replace(/\.ts$/, '.js')))],
  { cwd: root, stdio: 'inherit' },
)

child.on('exit', (code) => process.exit(code ?? 1))
