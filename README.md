# 守护皖安 · 网络攻击与防护双平台首页

本地联调需要 Node.js 22.17.1 或兼容版本，`llmsafety-ui`、`shouhu-wanan` 和 `shouhu-wanan-demo` 位于同一父目录，并已分别安装依赖。在 `llmsafety-ui` 运行：

```sh
npm run dev:classroom
```

打开 [统一首页](http://127.0.0.1:5196/)，选择教师、学生或演示身份登录。教师账号 `teacher1`，学生账号 `student1`（也可输入学号 `001`），演示账号 `yanshi`，密码均为 `123456`。演示身份的情景入口打开皖安城同屏演示。右上角账号菜单可以退出。仅为本地前端原型，当前标签页只记住角色，不提供服务端认证，也不改变课堂代号或限制原有直达地址。

登录后提供两个独立入口：

- 情景平台：教师进入[原版六幕同屏](http://127.0.0.1:5438/#stage)，学生进入[原版学生课堂](http://127.0.0.1:5437/)。思政案例库位于同一教师端的 `#cases`。启动时复用已运行的原版课堂；如用其他地址，可分别指定 `VITE_ORIGINAL_SCENE_URL` 和 `VITE_ORIGINAL_SCENE_STUDENT_URL` 为原版教师端和学生端根地址（构建默认 `/original/` 和 `/original-student/`）。
- [实战平台](http://127.0.0.1:5196/practice)：九案实战中心。点击左上角盾徽回到首页。各案的「进入情景平台」对应 [九案同屏](http://127.0.0.1:5638/#stage)（学生端 5637），与原版六幕课堂分开存档。

九案同屏选案后先研判、抉择，教师发布实战，再由学生打开「进入实战平台」。复测后选择一轮「选定并带回情景」，现场确认采纳、复核、复测，教师再推进反思。案 8 还要完成两项证据核对。端口冲突时用 `npm run dev:classroom -- --offset=10` 一起调整端口。九案进度保存在 `shouhu-wanan-demo/.classroom/practice-<学生端口>.json`。

实战首页的「进入实战」是自主练习，使用本案预设的脱敏教学样本。独立练习不会改动情景课堂。九案复测按守护者代号保存在本机当前站点，代号不是登录凭证。只在同一课堂窗口校验并带回本轮防线选项，不回传答题原文、学号或成绩。大模型与 Web 专项保留自己的运行方式和记录口径，不计入九案进度。原版 SafeLLM 首页在 `/safellm`。

独立启动时，实战端和九案情景端各自运行 `npm run dev`，默认端口为 5173、5337、5338。原版另在 `shouhu-wanan` 运行 `npm run dev:demo -- --offset=100`。生产构建默认 `/` 为统一首页，`/practice` 为实战平台，`/wanan/` 为九案情景演示版，`/original/` 需单独提供原版情景服务或通过 `VITE_ORIGINAL_SCENE_URL` 指定。可用实战端 `VITE_SCENE_URL`、`VITE_SCENE_STUDENT_URL` 和情景端 `VITE_PRACTICE_URL` 配置受信任的部署地址。单页路由需要回退到对应站点的 `index.html`。教师同屏为本地演示用途，未提供身份认证，请勿直接暴露到公网。

双端浏览器验收：在 `shouhu-wanan-demo` 运行 `node --experimental-strip-types tests/browser/practice.mjs`，手机布局追加 `mobile`，增加案 1 至 6、9 的联动检查追加 `all`。测试使用随机端口与内存课堂，不读取或修改正在使用的课堂存档。

## 原平台开发说明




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
