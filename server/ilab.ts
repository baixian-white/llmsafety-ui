import { createHash } from 'node:crypto'
import type { ServerConfig } from './config'
import { ApiError } from './security'

export interface IlabResult { code: number; msg?: string; id?: string; [key: string]: unknown }
export interface IlabToken extends IlabResult { access_token: string; expires_time: number; un?: string; dis?: string }

export class IlabClient {
  constructor(private config: ServerConfig, private request: typeof fetch = fetch) {}

  private signature(value: string) {
    return createHash('md5').update(value + this.config.ilabAppId + this.config.ilabSecret, 'utf8').digest('hex').toUpperCase()
  }

  private async call(path: string, params: Record<string, string>, body?: BodyInit): Promise<IlabResult> {
    if (!this.config.ilabAppId || !this.config.ilabSecret) throw new ApiError(503, '尚未配置 ilab 接入密钥')
    const url = new URL(`/open/api/v2/${path}`, this.config.ilabBaseUrl)
    url.search = new URLSearchParams(params).toString()
    try {
      const response = await this.request(url, {
        method: body === undefined ? 'GET' : 'POST', body,
        headers: body === undefined || body instanceof Uint8Array ? {} : { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000), redirect: 'error',
      })
      if (!response.ok) throw new Error('upstream HTTP error')
      const result: unknown = await response.json()
      // data_get returns { meta, data } on success, without the code used by upload APIs.
      if (path === 'data_get' && result && typeof result === 'object' && !('code' in result)
        && 'meta' in result && result.meta && typeof result.meta === 'object'
        && 'data' in result && Array.isArray(result.data)) return { ...result, code: 0 }
      if (!result || typeof result !== 'object' || !('code' in result) || typeof result.code !== 'number') throw new Error('invalid response')
      return result as IlabResult
    } catch {
      // Never include a URL containing ticket/access_token in browser responses or logs.
      throw new ApiError(502, 'ilab 请求未获得有效响应，请查询回传状态后重试')
    }
  }

  async login(ticket: string): Promise<IlabToken> {
    // The HTTP JSON parser already provides the decoded ticket. Encode exactly once via URLSearchParams.
    const result = await this.call('token', { ticket, appid: this.config.ilabAppId, signature: this.signature(ticket) })
    if (result.code !== 0) throw new ApiError(401, `ilab 身份验证失败（${result.code}），请从实验空间重新进入`)
    if (typeof result.un !== 'string' || !result.un || typeof result.access_token !== 'string' || typeof result.expires_time !== 'number') {
      throw new ApiError(502, 'ilab 身份响应不完整')
    }
    return result as IlabToken
  }

  async refresh(originalToken: string): Promise<IlabToken> {
    const result = await this.call('token/refresh', {
      access_token: originalToken, appid: this.config.ilabAppId, signature: this.signature(originalToken),
    })
    if (result.code !== 0 || typeof result.access_token !== 'string' || typeof result.expires_time !== 'number') {
      throw new ApiError(401, 'ilab 授权已失效，请从实验空间重新进入')
    }
    return result as IlabToken
  }

  upload(token: string, payload: unknown) {
    return this.call('data_upload', { access_token: token }, JSON.stringify(payload))
  }

  getResult(token: string, originId: string, username: string) {
    return this.call('data_get', {
      access_token: token, appid: this.config.ilabAppId,
      signature: this.signature(token), originId, username,
    })
  }

  uploadReport(token: string, originId: string, filename: string, content: Uint8Array) {
    return this.call('attachment_upload', {
      access_token: token, appid: this.config.ilabAppId, originId, filename,
      title: '大模型安全实验报告', remarks: '',
    }, content as BodyInit)
  }
}
