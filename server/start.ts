import { createServer } from 'node:http'
import { createXiaoanHandler } from './xiaoan.ts'

const server = createServer(createXiaoanHandler(process.env.DEEPSEEK_API_KEY))
server.listen(18201, '127.0.0.1', () => {
  console.log('Xiaoan API: http://127.0.0.1:18201/api/xiaoan')
})
