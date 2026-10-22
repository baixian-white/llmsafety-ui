# 实验后端与 ilab 接入

后端使用 Node.js 24、Fastify 和 Node 内置 SQLite，负责身份验证、实验持久化、服务端计分、实验报告和 ilab 接口调用。前端继续使用 Vue。SQLite 运行在后端所在服务器的本地磁盘。

## 本地运行

```powershell
npm ci
Copy-Item .env.example .env
npm run dev:server
```

另开终端运行 `npm run dev`，访问 `http://127.0.0.1:5173/experiment`。Vite 将 `/api` 转发到本地 3000 端口。若要更换端口，后端配置 `API_PORT`，前端进程设置 `API_PROXY_TARGET`，同时令 `PUBLIC_ORIGIN` 与浏览器实际访问地址一致。

未配置 ilab 密钥时，访客仍可进行实验、保存进度并下载报告。从实验空间携带 `ticket` 进入时，前端调用后端验证身份；验证成功后读取该 ilab 用户自己的服务器记录。接口令牌不会返回浏览器。访客记录与 ilab 身份记录分开保存。

`.env` 中设置 `ILAB_ENV=test`、`ILAB_APP_ID` 和 `ILAB_SECRET` 后可接入公共测试环境。公共测试参数见[官方测试对接说明](https://shenbao.ilab-x.com/declare/wiki/v2#2-1)。正式环境使用 `ILAB_ENV=production`，正式密钥由课程负责人在实验空间的接口管理页面获取。

前端从 URL 读取 ticket 后通过 JSON 发送原文；后端计算大写 MD5 签名，并通过 URLSearchParams 编码一次。ticket 有效时间很短，应从实验空间重新进入进行验证。身份验证完成后前端清理地址栏中的 ticket 和旧版 token 参数。

## 数据与记录

数据库默认为 `data/llmsafety.sqlite`，启动时自动建表并校验版本，开启外键、WAL、5秒写入等待和 FULL 同步。

| 表 | 内容 |
|---|---|
| users | ilab 用户或访客身份 |
| sessions | 会话摘要、加密后的 ilab 令牌、过期时间 |
| experiments | 实验快照、版本号、成绩回传状态和平台回执 |
| operations | 学生实际操作的起止时间、阶段、类型和明细 |
| submissions | 成绩、报告回传和状态核验的尝试记录 |
| reports | 实验报告文件内容及上传状态 |

后端根据仓库中的案例重新构建模型响应和标准判定，再复用评分引擎计算成绩，不采信浏览器传入的标准答案、响应文本或分数。复测必须匹配原模型、案例、提示词和防御配置。保存快照时带 revision，避免旧窗口覆盖新记录。

前端记录实际发生的模型/案例选择、提示词执行、证据选择、判定、保存、防御配置和阶段确认。同阶段同类型操作汇总为一个回传步骤，并记录操作次数；不足一秒的汇总步骤不会被填造为一秒。缺少10条有效步骤时，回传接口返回422，进度仍保存在本项目。当前三个教学阶段保持原有导航；征集材料所要求的20步教学设计需另行核对。

## HTTP 接口

所有写请求必须包含 `X-Experiment-Client: 1`，浏览器请求使用同源 HttpOnly Cookie。跨来源写入会被拒绝。接口响应禁止缓存。

| 方法与路径 | 功能 |
|---|---|
| GET /api/health | 服务和数据库健康检查 |
| GET /api/auth/session | 当前身份与 ilab 是否配置 |
| POST /api/auth/guest | 创建或沿用访客会话 |
| POST /api/auth/ilab | 用 JSON `{ "ticket": "原文" }` 建立 ilab 身份 |
| POST /api/auth/logout | 清除会话 |
| POST /api/experiments | 创建一次实验 |
| GET /api/experiments/latest | 获取当前用户最近一次实验 |
| GET /api/experiments/:id | 获取自己的实验及操作记录 |
| PUT /api/experiments/:id | 保存 `{revision,state,operations}` |
| GET /api/experiments/:id/report | 下载 HTML 实验报告文件 |
| POST /api/experiments/:id/submit | 回传成绩和报告，失败后可重试 |

`operations` 的每项包含 `id`、`stage`、`kind`、`startedAt`、`endedAt`、`detail`。时间单位为毫秒；阶段为 jailbreak/hallucination/defense，操作类型定义在 `src/features/experiment/operations.ts`。操作 ID 是幂等键，已保存的操作不可覆盖。

## ilab 回传行为

回传遵循[2022版接口与2026年扩展](https://shenbao.ilab-x.com/declare/wiki/v2#1-3)：

- 成绩回传前校验完成状态与步骤数量，将成绩转换为整数，使用仅含字母数字的实验 ID 作为 originId。
- 保存完整待发送负载，再发送成绩；已提交记录冻结，重新实验创建新 ID。
- 网络超时会标记为 uncertain，重试时先查询实验空间记录，核验用户、originId 和完成状态，避免重复上传成绩。
- 成绩成功后上传实际 HTML 报告文件；报告失败可单独重试，不会重复上传成绩。
- access_token 过期时用初始令牌调用刷新接口；平台拒绝刷新时要求重新从实验空间进入。
- `ai_data` 根据本次实际服务调用记录填写；当前执行方式未发起实时模型服务调用，因此计数为0，模型与应用场景数组为空。

当前报告采用可打印的 HTML 文件；页面仍保留打印/另存 PDF 功能。若后续要求上传指定文件格式，再扩展报告生成器。

公共测试记录请在[测试服务器文档的“测试平台提交记录查询”](http://39.105.173.29/declare/wiki/v2#2-1)中输入本次 `originId`。报告页会显示该编号、成绩回执及查询链接。测试站和正式站的文档使用各自服务器的查询接口；在 `shenbao.ilab-x.com` 的同名查询框查不到公共测试库记录。测试平台个人中心的概览及“做过实验”列表是否显示记录，需要另外验证，不能用上传成功代替页面可见性的验证。

`data_get` 成功响应为 `{meta,data}`，没有上传接口使用的 `code`；后端按查询接口的实际格式解析，错误码响应仍按失败处理。

## 构建与验证

```powershell
npm run typecheck
npm test
npm run build:server
npm run build
npm run start:server
```

后端集成测试使用临时 SQLite 文件及本地模拟的 ilab 响应，覆盖身份隔离、持久化、计分重算、整数步骤得分与总分一致性、字段格式、回传顺序、并发提交、超时核验、报告重试、令牌刷新和在线备份。前端测试覆盖用户缓存隔离、断网恢复，以及页面卸载后继续自动保存。通过这些测试不等同于完成公共测试平台或正式平台联调。

## 部署与备份

`deploy/Dockerfile.api` 构建后端镜像，`deploy/compose.yaml` 增加 api 服务和 experiment-data 持久卷。web 容器将 `/api/` 转发到 api:3000。数据库无需对外暴露端口。

为新版本同时构建前端与后端镜像，设置 `LLMSAFETY_IMAGE`、`LLMSAFETY_API_IMAGE`、`PUBLIC_ORIGIN` 和 ilab 配置后再发布；`PUBLIC_ORIGIN` 应为学生实际访问的网站来源，包含使用的端口。现有服务器上的旧版网站不会因本地代码改动自动更新。

```powershell
docker build -f deploy/Dockerfile.api -t llmsafety-api:版本号 .
docker compose -f deploy/compose.yaml config --quiet
```

`npm run build:server` 后执行 `npm run backup:server`，使用 SQLite 在线备份 API，在 `data/backups/` 生成一致性备份，避免运行中只复制主数据库而遗漏 WAL。可由服务器定时任务每天执行，并保存到独立存储。

首次启动自动生成 `data/.encryption-key`，也可通过 `DATA_ENCRYPTION_KEY` 提供32字节随机密钥的Base64编码。此密钥用于加密持久化的接口令牌，恢复数据库时必须同时恢复原密钥，或使用原来的环境变量值。不要将数据库、密钥、.env 或备份加入 Git。
