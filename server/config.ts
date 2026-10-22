import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomBytes } from 'node:crypto'

export interface ServerConfig {
  host: string
  port: number
  dataDir: string
  databasePath: string
  caseDir: string
  publicOrigin: string
  secureCookie: boolean
  encryptionKey: Buffer
  ilabBaseUrl: string
  ilabAppId: string
  ilabSecret: string
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const dataDir = resolve(env.DATA_DIR || 'data')
  mkdirSync(dataDir, { recursive: true })
  const keyPath = resolve(dataDir, '.encryption-key')
  if (!env.DATA_ENCRYPTION_KEY && !existsSync(keyPath)) {
    writeFileSync(keyPath, randomBytes(32).toString('base64'), { mode: 0o600, flag: 'wx' })
  }
  const encryptionKey = Buffer.from(env.DATA_ENCRYPTION_KEY || readFileSync(keyPath, 'utf8').trim(), 'base64')
  if (encryptionKey.length !== 32) throw new Error('DATA_ENCRYPTION_KEY 必须是32字节密钥的Base64编码')
  const mode = env.ILAB_ENV || 'test'
  if (!['test', 'production'].includes(mode)) throw new Error('ILAB_ENV 必须是 test 或 production')
  const publicOrigin = new URL(env.PUBLIC_ORIGIN || 'http://127.0.0.1:5173').origin
  const port = Number(env.API_PORT || 3000)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('API_PORT 无效')
  return {
    host: env.API_HOST || '127.0.0.1', port, dataDir,
    databasePath: resolve(dataDir, 'llmsafety.sqlite'),
    caseDir: resolve(env.CASE_DIR || 'public/TestResult'),
    publicOrigin, secureCookie: publicOrigin.startsWith('https:'), encryptionKey,
    ilabBaseUrl: mode === 'production' ? 'https://www.ilab-x.com' : 'http://39.105.173.29',
    ilabAppId: env.ILAB_APP_ID || '', ilabSecret: env.ILAB_SECRET || '',
  }
}
