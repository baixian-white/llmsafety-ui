# 腾讯云 Docker 部署记录

## 2026-11-05 教学界面更新发布

- 当前发布编号：`20261105-174152-cb264c1`。
- 公网实验入口：`http://49.232.37.167:18020/simulation`；首页仍为 `http://49.232.37.167:18020/`。
- 来源：本地 `Fan` 分支 `cb264c10ba44ea70ba8b00ca2d853905907899ee`，以及本次发布验证脚本与回退说明调整。实际工作区源码与运行包已归档并记录 SHA-256。
- 更新内容：案例卡片、六类基础讲解与教学插图、概念页和实验工作区布局。全部 18 个案例定义、题目、选项、答案与版本号均与上一发布一致。
- 发布目录：`/opt/llmsafety-ui/releases/20261105-174152-cb264c1`；当前发布链接为 `/opt/llmsafety-ui/current`。
- 前端镜像：`llmsafety-ui:20261105-174152-cb264c1`；API 镜像：`llmsafety-simulation-api:20261105-174152-cb264c1`。
- 入口链路继续使用公网 18020 → 宿主机 Nginx → 回环端口 18200 → 前端容器，API 经 Docker 内部网络访问。

验证结果：仿真模块与服务端类型检查通过，31 项自动测试通过，Vite 生产构建成功。
候选环境在真实浏览器中遍历 18 个案例、54 条分支，全部完成并验证刷新恢复；另在 390px 手机尺寸完成文件清理案例的三条分支。
六类基础讲解在桌面浅色和手机深色模式下完成图片加载、展开/收起、键盘操作和刷新状态验证。
公网入口复验全部 18 个案例 API，并分别在 1440px 和 390px 完成年龄案例、文件清理案例的三条分支。
浏览器脚本错误和失败请求均为 0。升级前保存的一份年龄案例完成记录在新版本中恢复成功，答案、分支和完成状态一致，刷新后仍保留。
生产前端和 API 均为 `running / healthy`，重启次数为 0；已核对其他现有服务容器 ID 与宿主机 Nginx 配置和发布前一致。

本地报告与截图：项目同级 `deployment-artifacts/20261105-174152-cb264c1`。
服务器发布目录中保存源码、运行包、校验和、Compose 环境文件、发布清单、浏览器报告及服务器验证结果。
学习助手当前为 `unconfigured`，固定案例和进度保存可用。

运维命令：

```bash
cd /opt/llmsafety-ui/current
docker compose --env-file release.env -f deploy/compose.yaml ps
curl --fail http://127.0.0.1:18020/healthz
```

上一发布 `20261105-075335-d0ae7c4` 的镜像和完整发布目录已保留。
需要回退时执行 `bash /opt/llmsafety-ui/releases/20261105-174152-cb264c1/rollback.sh`，同时恢复上一版本前端和 API。

## 2026-11-05 早间发布记录

- 公网首页：`http://49.232.37.167:18020/`。
- 仿真实验：`http://49.232.37.167:18020/simulation`，案例深层路由为 `/simulation/:caseId`。
- 发布编号：`20261105-075335-d0ae7c4`。
- 发布目录：`/opt/llmsafety-ui/releases/20261105-075335-d0ae7c4`，当前发布链接为 `/opt/llmsafety-ui/current`。
- 发布来源：本机 `llmsafety-ui` 项目的 `Fan` 分支，基础提交 `d0ae7c41d8ca151387f5e56d1dc7f46137547338`，包含本次生产监听与部署配置的工作区修改。构建输入以发布目录内的源码归档为准。
- 前端镜像：`llmsafety-ui:20261105-075335-d0ae7c4`。
- API 镜像：`llmsafety-simulation-api:20261105-075335-d0ae7c4`。
- 访问链路：公网 18020 → 既有宿主机 Nginx → 回环端口 18200 → 前端容器 8080；`/api/simulations` 在 Docker 网络内转发到 `simulation-api:8787`。
- 当前固定案例共 18 个，学习进度保存在访问者浏览器中。学习助手状态为 `unconfigured`，可按 `deploy/README.md` 配置服务器专用凭据文件。

验证结果：`check:simulation` 通过，`test:simulation` 共 30 项通过，Vite 生产构建通过。
独立临时环境和公网入口均使用真实浏览器验证：桌面 1440px 和手机 390px 分别完成一个案例的全部三条分支，刷新后恢复进度；全部 18 个案例 API 返回正确案例 ID，首页正常渲染，无浏览器脚本错误或请求失败。
前端和 API 容器均为 `running / healthy`，重启次数为 0。核对既有其他服务的容器 ID 与发布前一致。

发布目录保存 `source.tar.gz`、`runtime.tar.gz`、`SHA256SUMS`、`release.env`、`release-manifest.json`、`server-verification.json`、`production-browser-report.json` 和 `rollback.sh`。
本地发布件与浏览器截图保存在项目同级的 `deployment-artifacts/20261105-075335-d0ae7c4`。

运维命令在服务器执行：

```bash
cd /opt/llmsafety-ui/current
docker compose --env-file release.env -f deploy/compose.yaml ps
curl --fail http://127.0.0.1:18020/healthz
```

上一发布 `20261021-53c6464-worktree-01` 的镜像、源码归档和配置已保留。
需要回退时执行当前发布目录中的 `bash rollback.sh`，其会恢复上一前端并停止新增的仿真 API。
本次更新的生产配置见 `deploy/README.md`。

## 2026-10-21 历史发布记录

核验日期：2026-10-21（Asia/Shanghai）。

## 当前部署

- 服务器：腾讯云北京 CVM，`49.232.37.167`，SSH 别名 `tencent-49`。
- 网站首页：`http://49.232.37.167:18020/`。
- 虚拟仿真实验：`http://49.232.37.167:18020/experiment`。
- Git 分支：`feat/virtual-experiment`。
- 基础提交：`53c64645fb64ce082d4e10a1bd70010d94472f76`。
- 本次包含该分支当前工作区未提交的三阶段实验改动，完整源码快照已归档；不能仅凭基础提交复现本次发布。
- 发布编号：`20261021-53c6464-worktree-01`。
- 发布目录：`/opt/llmsafety-ui/releases/20261021-53c6464-worktree-01`。
- Docker Compose 项目、容器名称均为 `llmsafety-ui`。
- 镜像：`llmsafety-ui:20261021-53c6464-worktree-01`。
- 实际镜像 ID：`sha256:4f12b20485cad108f155669933d1049341924d1d4797ebdd7421613c21a8bfdb`。

访问链路：公网 TCP 18020 → 宿主机 Nginx → `127.0.0.1:18200` → Docker 容器 8080。

宿主机配置为 `/etc/nginx/conf.d/llmsafety-ui.conf`，对应仓库文件 `deploy/tencent-nginx.conf`。
容器使用 `deploy/nginx.conf`，支持 Vue 路由直接访问和刷新，案例数据由镜像内静态文件提供。
本项目无服务端数据库或上传目录，实验进度保存在访问者浏览器的 localStorage 中。不同服务器/端口属于不同来源，浏览器实验进度不会自动迁移。

## 发布输入与校验

本地快照目录：`G:\CODE2\大模型安全\tmp\tencent-deploy-20261021-01`。
发布目录中保存以下文件：

| 文件 | SHA-256 / 用途 |
| --- | --- |
| `source.tar.gz` | `9357c45a35e06158879e5939c63476f8d7f7948bd732b25b3c348bd86c922307`；构建前的完整项目快照，不含 node_modules、Git 元数据和本地密钥 |
| `runtime.tar.gz` | `80e8759062697fb40fddfe5a0375eaf3aadb01c59a4686761438c97a51bfee91`；已构建的 index 与容器配置 |
| `release.env` | 指定本次镜像、`127.0.0.1` 绑定地址和内部映射端口 18200，无凭据 |
| `tencent-nginx.conf` | 最终宿主机入口配置；在首次源码归档后单独添加 |
| `release-manifest.json` | 发布来源、网络入口和验证结果 |

构建使用 Node.js 22.17.1、npm 10.9.2 和项目现有锁定依赖。Vite 产物目录为 `index`。
Nginx 基础镜像通过摘要固定：
`nginx@sha256:970364228b1e4f932abc22d321932816782cca8a20b85a77552a7cfe9acfb3b5`。
Docker 构建仅复制前端产物；镜像内没有源码、凭据或构建工具。
容器以 nginx 用户运行，根文件系统只读，限制 128 MiB 内存、0.5 CPU，并配置健康检查和自动重启。

## 本次验证

- `npm run typecheck`、`npm test`、`npm run build` 均通过；5 个测试文件、43 项测试通过。
- 新镜像先在独立临时容器验证 Nginx 语法、健康接口和深层路由，验证后删除临时容器。
- 公网首页、`/healthz`、`/experiment`、`/experiment/run`、越狱与幻觉案例 JSON 均为 HTTP 200。
- 从本机和另一台云服务器验证公网健康接口成功。
- 真实浏览器在公网入口完成越狱测试、幻觉测试、防御开关、同案例复测、证据保存与评分；阶段得分 30 / 30 / 40，报告总分 100。
- 生成实验报告后刷新页面，三个阶段记录与分数保留；浏览器控制台错误数为 0。
- 原有“人工智能安全测试平台”页面正常加载。
- 验收截图：`output/playwright/tencent-release-report.png`。
- 最终容器状态 `running / healthy`，`RestartCount=0`、`OOMKilled=false`。

## 常用运维命令

以下命令在服务器上执行：

```bash
sudo docker compose --env-file /opt/llmsafety-ui/releases/20261021-53c6464-worktree-01/release.env -f /opt/llmsafety-ui/releases/20261021-53c6464-worktree-01/deploy/compose.yaml ps
sudo docker logs --tail 50 llmsafety-ui
curl --fail http://127.0.0.1:18020/healthz
```

重新部署时，创建新的发布目录与版本标签，保留当前发布件作为回退版本；先完成类型检查、测试、构建和校验，再更新该项目的 Compose 配置。只操作 `llmsafety-ui` 服务。
宿主机 Nginx 配置改变时，先执行 `sudo nginx -t`，通过后执行 `sudo systemctl reload nginx`。

## 网络记录与同机服务

最初尝试 Docker 直接发布公网 18200，但外部请求超时。该服务器部署文档另有 Docker 公网转发与透明代理回包冲突的记录，因此最终采用宿主机 Nginx 终止公网连接、转发到 Docker 回环端口的结构。
18020 此前已停止监听；本次作为独立网站入口重新使用。用户于 2026-10-21 在腾讯云控制台放行入站 TCP 18020，随后公网验证通过。
Docker 18200 仅绑定回环地址，无需对公网放行。

同机 Open edX 的 18000、18010、18120 入口、容器和数据，以及 social-growth 原有 80 端口站点均保留。本次未改动原阿里云服务器上的旧站。
