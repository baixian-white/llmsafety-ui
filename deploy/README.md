# 当前仿真项目的腾讯云部署

前端构建目录为 `index`，生产入口为 `http://49.232.37.167:18020/simulation`。
宿主机 Nginx 将请求转发到回环端口 18200；前端容器在 Docker 内通过
`simulation-api:8787` 访问配套 API。API 无公网端口，固定案例来自本次源码。
学习进度保存在浏览器 localStorage 中，同一 IP 和端口下的进度按案例版本恢复。

## 发布

1. 在项目根目录执行 `npm.cmd run check:simulation`、`npm.cmd run test:simulation`、`npm.cmd run build`。
2. 归档实际工作区源码和构建产物，排除 Git、node_modules、环境凭据及本地审阅资料，记录 SHA-256。
3. 在 `/opt/llmsafety-ui/releases/新发布编号` 解包，使用 `deploy/Dockerfile` 和
   `deploy/Dockerfile.api` 构建带版本标签的镜像，传入 `SOURCE_REVISION` 和 `SOURCE_SNAPSHOT`。
4. 按 `release.env.example` 生成 `release.env`。先用独立 Compose 项目、容器名和空闲回环端口验证。
5. 生产运行 `docker compose --env-file 发布目录/release.env -f 发布目录/deploy/compose.yaml up -d --wait`。
   切换前保留原 Compose 文件、发布环境文件、镜像及宿主机 Nginx 配置，准备回退命令。
6. 验证 `/healthz`、首页、案例目录、全部案例 API、深层路由刷新及浏览器操作与进度恢复。

## AI 学习助手

如需启用，在服务器 `/opt/llmsafety-ui/shared/simulation.env` 中配置
`TUTOR_API_BASE_URL`、`TUTOR_MODEL`、`TUTOR_API_KEY`，文件权限设为 600。
Compose 会在文件存在时加载。更新后重新创建 `simulation-api` 服务。
没有该配置时，固定案例学习和进度保存可用，助手状态为 `unconfigured`。
本地开发继续默认绑定 `127.0.0.1`，容器通过 `SIMULATION_HOST=0.0.0.0` 接受内部请求。

## 回退

使用上一发布目录的 Compose 文件和环境文件重新启动上一版本的全部项目服务（包括
`web` 和 `simulation-api`）。每次发布在服务器生成对应上一版本的 `rollback.sh`。
保留发布件，不执行卷删除或 Docker 全局清理。
`DEPLOY.md` 保留历史发布记录，最新发布事实另见发布目录中的 `release-manifest.json`。
