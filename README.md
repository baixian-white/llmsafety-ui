# Vue 3 + TypeScript + Vite




This template should help get you started developing with Vue 3 and TypeScript in Vite. The template uses Vue 3 `<script setup>` SFCs, check out the [script setup docs](https://v3.vuejs.org/api/sfc-script-setup.html#sfc-script-setup) to learn more.

Learn more about the recommended Project Setup and IDE Support in the [Vue Docs TypeScript Guide](https://vuejs.org/guide/typescript/overview.html#project-setup).

# 运行
> 1. 下载安装 [nodejs](https://nodejs.cn/download/)
> 2. 打开项目命令行运行 npm run dev

## 小安课程问答

默认使用本地课程资料，未配置密钥时不会上传问题。问答内容只保留在当前页面的内存中，刷新页面或新建对话即可清空。

启用 DeepSeek 时，在项目根目录的 `.env.local` 设置 `DEEPSEEK_API_KEY`（格式见 `.env.example`），或在服务进程环境中设置同名变量，然后重启服务。不要使用 `VITE_` 前缀，也不要把密钥放进前端代码、静态目录或 Git。开发与预览服务器均已内置 `/api/xiaoan`，无需另起服务。`GET /api/xiaoan` 返回的 `enabled` 表示是否已配置密钥，不代表供应商鉴权或余额检查通过。

在线问答只发送本次提问和最多四轮最近的在线对话，不读取实验记录。模型不可用时，命中的课程问题仍由本地资料回答，回复旁标明来源。

### 静态站点部署（可选）

仅部署 `index/` 时可使用本地问答。需要在线问答时，在宿主机使用 Node.js 22.17.1 或兼容版本运行 `npm run assistant`，并在现有宿主机 Nginx 的 `server` 块中加入以下精确路由。无需开放额外公网端口。

```nginx
location = /api/xiaoan {
    proxy_pass http://127.0.0.1:18201;
    proxy_set_header Host $http_host;
    client_max_body_size 64k;
    proxy_read_timeout 35s;
}
```

单进程默认限制每分钟 60 次模型调用和 4 个并发请求。公网启用前应在网关配置 HTTPS、访问控制和调用配额，避免未授权调用产生费用。
