import { accessSync, constants } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

export function executableDirs(envPath = process.env.PATH ?? '', home = homedir()): string[] {
  const fromPath = envPath.split(path.delimiter).filter(Boolean)
  const extra = [
    path.join(home, '.local', 'bin'),
    path.join(home, '.npm-global', 'bin'),
    path.join(home, 'bin'),
    '/usr/local/bin',
    '/usr/bin',
  ]
  return [...new Set([...fromPath, ...extra])]
}

export function commandFileNames(command: string): string[] {
  if (process.platform !== 'win32') return [command]
  return [`${command}.cmd`, `${command}.exe`, `${command}.bat`, command]
}

export function findExecutable(command: string, dirs = executableDirs()): string | null {
  for (const dir of dirs) {
    for (const name of commandFileNames(command)) {
      const full = path.join(dir, name)
      try {
        accessSync(full, constants.X_OK)
        return full
      } catch {
        continue
      }
    }
  }
  return null
}
