# 原生 Linux 部署注意事项

本项目基于妙搭全栈模板开发，虽然技术栈是 NestJS + React，但当前实现依赖妙搭运行时提供的数据库、登录、文件存储和前端平台能力。直接拷贝到普通 Linux 服务器上执行 `npm install && npm run build && npm start` 通常无法完整运行。

## 1. 运行环境与启动方式

- 运行环境要求：Node.js `>= 22.18.0`、npm `>= 10`。
- 构建命令：`npm run build`。构建过程会执行平台 CLI 初始化、生成 API/页面路由、并行构建 server/client，并裁剪 `dist/node_modules`。
- 生产启动脚本 `scripts/run.sh` 会进入 `dist/` 目录后执行 `node server/main.js`。
  - `server/main.ts` 使用 `process.cwd()/dist/client` 作为视图目录。
  - 如果直接从项目根目录执行 `node dist/server/main.js`，可能找不到构建后的 `index.html`，建议沿用 `scripts/run.sh` 的工作目录约定。
- `CLIENT_BASE_PATH` 必须与反向代理的访问路径一致：
  - 根路径部署：`CLIENT_BASE_PATH=/`
  - 子路径部署（如 `/s2s/`）：构建前端前设置 `CLIENT_BASE_PATH=/s2s/`，反向代理也保持同样前缀。
- 前端是 React Router SPA，反向代理需要把非 `/api`、非 `/static` 的请求回退到 `index.html`，否则刷新 `/architecture`、`/action-test` 等深链接会 404。

## 2. 必须替换或适配的妙搭平台能力

### 2.1 登录与用户身份

当前 `/api/s2s/*` 接口使用 `@NeedLogin()`，服务端通过 `req.userContext.userId` 判断登录态、保存个人 Key 覆盖以及记录 `createdBy` / `updatedBy`。

平台侧依赖网关注入用户身份，前端依赖 `axiosForBackend` 和平台登录态、CSRF。原生 Linux 部署需要二选一：

1. 在应用前增加统一网关或反向代理，完成 SSO / JWT 鉴权，并把可信的用户身份注入服务端；
2. 改造 `@NeedLogin()`、`userContext` 中间件和前端请求层，接入自建登录体系。

不要直接信任公网可伪造的用户身份请求头。

### 2.2 数据库

服务端通过 `PlatformModule.forRoot()` 注入 `PG_DATABASE`，平台底层使用以下配置：

- `SUDA_DATABASE_URL`
- 凭证文件 `/var/run/secrets/zti/credential`
- 平台 SQL 上下文中间件（用于设置 `app.user_id` 等会话变量）

迁移到普通 PostgreSQL 时需要注意：

- 仓库中只有 `server/database/schema.ts`，没有独立的 SQL migration / 建表脚本。需要从当前数据库导出完整 DDL，包括：
  - 表、索引、外键
  - `user_profile`、`file_attachment` 等自定义类型
  - 相关函数、默认值和 RLS policy
  - 需要保留的配置、人设、动作库等业务数据
- 部分字段默认值依赖 `current_setting('app.user_id')`，独立部署时需要提供设置当前请求用户的机制，或调整字段维护逻辑。
- `s2s_config` 中的 Vidu / Qwen / LLM / MiniMax API Key 存储在数据库内，不是环境变量。迁移时要保护数据库权限、备份和导出文件，不要把包含密钥的数据或 `.env` 提交到公开仓库。
- 建议 PostgreSQL 仅在内网开放，只允许应用服务器访问。

### 2.3 文件存储

项目多处使用妙搭文件存储：

- 前端 `dataloom.storage`：上传参考图图集、人设离线视频、音色复刻参考音频
- 前端 `getDefaultBucketId()`
- 服务端 `FileService.createSignedUrl()` / `download()`

原生 Linux 部署需要替换为自建 MinIO 或兼容 S3 的对象存储（也可以使用 OSS / COS）：

- 前端上传改为直传对象存储或通过后端签名上传
- 服务端 `S2sReferenceService`、`S2sPersonaService`、`QwenService` 中的 `FileService` 替换为对象存储实现
- 重新验证参考图 data URI、离线视频播放地址和签名 URL 过期时间

### 2.4 平台页面运行时

- `server/modules/view/view.controller.ts` 会向前端注入 `__platform__` 数据，前端 `AppContainer`、`resolveAppUrl`、`logger` 等依赖平台注入信息。
- `configureApp()` 会注册平台静态资源、CSRF、平台路由等中间件。
- `ViewContextMiddleware` 在 `NODE_ENV=production` 下会尝试向平台查询应用发布信息（`/b/<appId>/get_published_v2`）。脱离妙搭后可能失败或返回空数据，需要确认页面不会因此白屏，并替换相关运行时依赖。
- 如果保留 `@lark-apaas/fullstack-nestjs-core`，需要确认 `PlatformModule` 所需配置齐全；更彻底的做法是拆出普通 NestJS 入口，自行注册用户上下文、静态资源、数据库 provider 和文件服务。

## 3. 外部网络与浏览器实时链路

本项目的实时链路有一部分由浏览器直接连接：

- 浏览器直连 Vidu 信令 WebSocket（`wss://...`）
- 浏览器加载 ARTC SDK，拉取数字人音视频
- 浏览器直连 Qwen WebRTC
- 服务端只代理 SDP、LLM、TTS、Vidu 会话创建等 HTTP 请求

部署时需要注意：

- 站点必须使用 HTTPS，否则浏览器无法正常使用麦克风和摄像头，也会拦截 `wss://` / WebRTC。
- 允许浏览器访问 Vidu、ARTC、Qwen 的相关域名；企业内网如有出口白名单，需要放行对应域名及 WebRTC 所需端口。
- 服务器需要能出网访问 Vidu、QwenCloud / 百炼、MiniMax、LLM 服务以及飞书开放平台（如启用飞书能力）。
- 反向代理需要按需支持 WebSocket Upgrade；当前服务端本身不提供业务 WebSocket。
- 如通过公司代理出网，注意 Node.js `fetch` 默认不一定自动使用系统代理，需要配置代理 dispatcher 或网络出口。

## 4. 配置与安全

- 当前仓库 `.env` 仅包含日志配置，没有 API Key。生产环境不要把真实 `.env` 放进代码目录或公开仓库，建议使用 systemd `EnvironmentFile`、Docker Secret 或密钥管理服务。
- 生产环境建议关闭请求/响应体日志，避免记录人设内容或配置请求中的密钥：
  - `LOG_REQUEST_BODY=false`
  - `LOG_RESPONSE_BODY=false`
- `LOG_DIR` 指向可写目录并配置日志轮转，避免长期运行占满磁盘。
- 如启用飞书相关能力，需要配置 `LARK_APP_ID`、`LARK_APP_SECRET`、`FORCE_FRAMEWORK_ENVIRONMENT` 等环境变量；缺少配置时 `server/common/lark-openapi.ts` 会直接报配置错误。
- 按需设置 `BODY_SIZE_LIMIT` 和 Nginx `client_max_body_size`。
- 该应用按场调用 Vidu 计费，需要关注页面关闭、刷新、实例重启时是否仍能正确发送挂断信号，以及浏览器崩溃导致的会话残留。
- 多实例部署时 HTTP 层可横向扩展，但实时音视频连接仍在浏览器侧，服务端不转发音频帧。

## 5. 推荐部署拓扑

```text
浏览器
  │ HTTPS / WSS
  ▼
Nginx / 负载均衡
  ├─ /api、/static、/ → NestJS 服务（Node 22）
  ▼
NestJS
  ├─ PostgreSQL（自建或云数据库）
  ├─ S3 / MinIO / OSS 文件存储
  └─ 出网访问 Vidu / Qwen / MiniMax / LLM
```

进程管理建议使用 systemd、Docker 或 PM2；生产环境按 `dist/` 目录启动，不要使用 `npm run dev`。

## 6. 上线前检查清单

1. 在干净的 Linux 机器上执行 `npm ci && npm run build` 能成功。
2. 从正确工作目录以 `NODE_ENV=production` 启动，首页和深链接刷新正常。
3. 未登录访问 `/api/s2s/config` 返回 401，登录后返回 200。
4. 参考图上传、图集读取、签名 URL、离线视频播放正常。
5. 人设库、动作库、会话记录能正常写入 PostgreSQL，重启后数据仍在。
6. Omini 能创建 Vidu 会话、连上 ARTC 和 Qwen WebRTC，挂断后释放资源。
7. LLM+TTS 能调用 LLM 和 MiniMax，音频正常返回。
8. 确认日志中没有落盘 API Key。
