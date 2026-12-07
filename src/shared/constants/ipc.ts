export const IpcChannel = {
  ping: 'app:ping',
  dbHealth: 'db:health',
  settingsList: 'settings:list',
  settingsSet: 'settings:set',
  settingsDelete: 'settings:delete',
  secretsStatus: 'secrets:status',
  secretsSet: 'secrets:set',
  secretsClear: 'secrets:clear',
  agentsDetect: 'agents:detect',
  sessionsList: 'sessions:list',
  historyList: 'history:list',
  workerRun: 'worker:run',
} as const

export type IpcChannelName = (typeof IpcChannel)[keyof typeof IpcChannel]
