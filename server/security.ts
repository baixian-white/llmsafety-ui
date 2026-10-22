import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

export class ApiError extends Error {
  constructor(public statusCode: number, message: string) { super(message) }
}

export const newId = () => randomBytes(16).toString('hex')
export const hashSession = (value: string) => createHash('sha256').update(value).digest('hex')

export function encrypt(value: string, key: Buffer): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64')
}

export function decrypt(value: string, key: Buffer): string {
  const bytes = Buffer.from(value, 'base64')
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
  cipher.setAuthTag(bytes.subarray(12, 28))
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8')
}
