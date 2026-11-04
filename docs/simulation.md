# 仿真实验运行说明

仿真实验位于 `/simulation`，包含幻觉与事实核查、越狱与安全边界、提示词注入、隐私、偏见与公平性、智能体与工具使用安全六类，共十八个案例。每例提供概念学习、案例解析、三个交互分支及结果反馈。

案例使用固定教学材料与预设模型回答。学习进度按案例保存在当前浏览器的本地存储中。在线小助手独立调用模型服务，不修改案例材料、正确答案或评分。

## 安装与启动

使用 Node.js 24 LTS，在仓库根目录安装依赖：

```sh
npm ci
```

在第一个终端启动案例 API：

```sh
npm run dev:simulation-api
```

在第二个终端启动前端：

```sh
npm run dev
```

打开 <http://127.0.0.1:5173/simulation>。Windows PowerShell 可将上述 `npm` 写为 `npm.cmd`。

前端默认监听 `127.0.0.1:5173`，案例 API 默认监听 `127.0.0.1:8787`。Vite 将 `/api/simulations` 转发到案例 API；可以通过服务端环境变量 `SIMULATION_PORT` 和 Vite 启动环境变量 `SIMULATION_API_TARGET` 调整端口及代理目标。

API 不可用时，页面回退到随前端打包的同一组案例，固定学习流程仍可完成。

## 在线小助手

将仓库根目录的 `.env.simulation.example` 复制为 `.env.simulation`，在本地填写：

```dotenv
SIMULATION_PORT=8787
TUTOR_API_BASE_URL=
TUTOR_MODEL=
TUTOR_API_KEY=
```

`TUTOR_API_BASE_URL` 为兼容 Chat Completions 的接口基础地址，通常以 `/v1` 结尾。修改配置后重启案例 API。`.env.simulation` 已由 Git 忽略，实际凭证只由服务端读取。

未配置模型服务时，固定案例仍可学习，小助手状态为 `unconfigured`。真实上游的可用性需要使用部署环境中的配置单独验证。

## 源码与资源

| 路径 | 内容 |
| --- | --- |
| `src/simulation/module/` | 案例注册、六类基础讲解、案例材料、题目、反馈与进度处理 |
| `src/simulation/content.ts` | 年龄案例的既有教学内容 |
| `src/pages/simulation/` | 案例目录、学习页面与样式 |
| `src/components/simulation/` | 材料、题目、插图与小助手组件 |
| `public/simulation-data/` | 年龄案例的固定数据快照 |
| `public/simulation-illustrations/` | 页面插图、故事图片与原始图片 |
| `server/` | 案例读取及在线小助手 API |
| `tests/` | 案例结构、进度、材料证据、图片完整性和 HTTP 接口检查 |

测试所需的图片校验记录位于 `docs/simulation-module/image-evidence.json` 和 `docs/simulation-task-context/image-evidence.json`，题目证据快照位于 `docs/simulation-clarity-20261103/question-evidence.json`。这些文件应与案例及图片一起保留。

## 验证与构建

```sh
npm run check:simulation
npm run test:simulation
npm run build
```

构建输出位于 `index/`。生产托管需要为 `/simulation` 及其子路径配置单页应用回退；如需在线小助手，还应将 `/api/simulations` 转发到案例 API。Vite 的开发代理配置只适用于开发服务器。

可选浏览器检查入口为 `scripts/simulation-browser-qa.mjs`、`scripts/simulation-design-qa.mjs` 和 `scripts/simulation-story-qa.mjs`。它们需要另行安装 Playwright 和 Microsoft Edge，或用 `SIMULATION_PLAYWRIGHT_PATH` 指向已有 Playwright 的模块入口，并在前端、案例 API 启动后运行。检查生成的截图和报告保存在本地 `docs/simulation-*` 目录。
