import { loadEnvFile } from 'node:process'
import { existsSync } from 'node:fs'
import { loadConfig } from './config'
import { createServer } from './app'

if (existsSync('.env')) loadEnvFile('.env')
const config = loadConfig()
const { app } = await createServer(config, { logger: true })
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void app.close().then(() => process.exit(0)) })
try { await app.listen({ host: config.host, port: config.port }) }
catch (error) { app.log.error(error); await app.close(); process.exitCode = 1 }
