import { fileURLToPath } from 'node:url'
import { createServer, loadEnv } from 'vite'
import { startClassroom } from '../../shouhu-wanan-demo/server/start.mjs'

const offset = Number(process.argv.find(s => s.startsWith('--offset='))?.slice(9) ?? 0)
if (!Number.isSafeInteger(offset) || offset < 0 || offset > 59897) throw new Error('端口偏移必须为 0 到 59897 的整数')

const port = 5196 + offset
const studentPort = 5637 + offset
const host = '127.0.0.1'

async function originalScene() {
  const { VITE_ORIGINAL_SCENE_URL } = loadEnv('development', process.cwd(), 'VITE_ORIGINAL_SCENE_URL')
  if (VITE_ORIGINAL_SCENE_URL) return { teacherUrl: VITE_ORIGINAL_SCENE_URL }
  const studentPort = 5437 + offset
  const teacherPort = studentPort + 1
  const teacherUrl = `http://${host}:${teacherPort}/`
  try {
    const response = await fetch(`${teacherUrl}api/class`, { redirect: 'error', signal: AbortSignal.timeout(2500) })
    // Only the original demo exposes a matching student URL without the nine-case progress map.
    const state = response.ok && await response.json()
    if (state.role === 'teacher' && state.studentUrl === `http://${host}:${studentPort}/` &&
        state.round?.demo === true && !state.progress) return { teacherUrl, studentUrl: state.studentUrl }
    throw new Error('非原版演示课堂')
  } catch (error) {
    if (error.cause?.code !== 'ECONNREFUSED') {
      throw new Error(`无法确认 ${teacherPort} 上的原版课堂，请指定 VITE_ORIGINAL_SCENE_URL 或改用 --offset。`)
    }
  }
  const { startClassroom } = await import('../../shouhu-wanan/server/start.mjs')
  return startClassroom({
    edition: 'demo', studentPort, teacherPort,
    storePath: fileURLToPath(new URL(`../../shouhu-wanan/.classroom/round-demo-v3-${studentPort}.json`, import.meta.url)),
  })
}

process.env.VITE_PRACTICE_URL = `http://${host}:${port}/`
const classroom = await startClassroom({
  studentPort, teacherPort: studentPort + 1,
  storePath: fileURLToPath(new URL(`../../shouhu-wanan-demo/.classroom/practice-${studentPort}.json`, import.meta.url)),
})
process.env.VITE_SCENE_URL = classroom.teacherUrl
process.env.VITE_SCENE_STUDENT_URL = classroom.studentUrl

let app, original
async function close() {
  await Promise.all([app?.close(), classroom.close(), original?.close?.()])
}
async function shutdown() {
  await close()
  process.exit(0)
}
try {
  original = await originalScene()
  process.env.VITE_ORIGINAL_SCENE_URL = original.teacherUrl
  if (original.studentUrl) process.env.VITE_ORIGINAL_SCENE_STUDENT_URL = original.studentUrl
  app = await createServer({
    cacheDir: `node_modules/.vite-classroom-${port}`,
    optimizeDeps: { entries: ['index.html'] },
    server: { port, host, strictPort: true },
  })
  await app.listen()
  console.log(`统一首页 ${process.env.VITE_PRACTICE_URL}\n实战中心 ${process.env.VITE_PRACTICE_URL}practice\n原版同屏 ${original.teacherUrl}#stage\n九案同屏 ${classroom.teacherUrl}#stage\n九案学生端 ${classroom.studentUrl}`)
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
} catch (error) {
  await close()
  throw error
}
