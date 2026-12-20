import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { startClassroom } from '../../shouhu-wanan-demo/server/start.mjs'

const offset = Number(process.argv.find(s => s.startsWith('--offset='))?.slice(9) ?? 0)
if (!Number.isSafeInteger(offset) || offset < 0 || offset > 59897) throw new Error('端口偏移必须为 0 到 59897 的整数')

const port = 5196 + offset
const studentPort = 5637 + offset
const host = '127.0.0.1'

process.env.VITE_PRACTICE_URL = `http://${host}:${port}/`
const classroom = await startClassroom({
  studentPort, teacherPort: studentPort + 1,
  storePath: fileURLToPath(new URL(`../../shouhu-wanan-demo/.classroom/practice-${studentPort}.json`, import.meta.url)),
})
process.env.VITE_SCENE_URL = classroom.teacherUrl
process.env.VITE_SCENE_STUDENT_URL = classroom.studentUrl

let app
async function close() {
  await Promise.all([app?.close(), classroom.close()])
}
async function shutdown() {
  await close()
  process.exit(0)
}
try {
  app = await createServer({
    cacheDir: `node_modules/.vite-classroom-${port}`,
    optimizeDeps: { entries: ['index.html'] },
    server: { port, host, strictPort: true },
  })
  await app.listen()
  console.log(`统一首页 ${process.env.VITE_PRACTICE_URL}\n实战中心 ${process.env.VITE_PRACTICE_URL}practice\n九案教师端 ${classroom.teacherUrl}\n九案学生端 ${classroom.studentUrl}\n九案同屏 ${classroom.teacherUrl}#stage`)
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
} catch (error) {
  await close()
  throw error
}
