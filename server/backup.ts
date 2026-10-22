import { backup } from 'node:sqlite'
import { mkdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadEnvFile } from 'node:process'
import { loadConfig } from './config'
import { openDatabase } from './database'

if (existsSync('.env')) loadEnvFile('.env')
const config = loadConfig()
const folder = resolve(config.dataDir, 'backups')
mkdirSync(folder, { recursive: true })
const db = openDatabase(config.databasePath)
try {
  const target = resolve(folder, `llmsafety_${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`)
  await backup(db, target)
  console.log(`数据库备份已保存：${target}`)
} finally { db.close() }
