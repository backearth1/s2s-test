# S2S测试

实时语音与数字人体验台：Qwen-Omni Realtime 负责听与说，Vidu 组件版数字人负责演，ARTC 负责实时音视频播放。

## 功能

- **Omini**：浏览器麦克风采集 → WebRTC 直连 Qwen-Omni → 24k PCM 按实时节奏喂给 Vidu 数字人，支持文字提问、摄像头、动作与规则触发、背景音乐。
- **LLM+TTS**：文字输入 → OpenAI 兼容模型对话 → MiniMax TTS 合成 PCM → 喂给 Vidu 数字人，全程由 ARTC 主舞台播放数字人画面与声音。
- **动作库测试**：维护动作库与动作条目，手动或自动向 Vidu 下发 `type=9` 动作指令，支持 S3 参考图下发、动作评价与手动命令。
- **人设库**：维护数字人形象、音色、人设文本、空闲动作、离线视频、动作库规则和参考图规则。
- **会话记录**：查看会话记录、转录内容和链路指标。
- **流程架构**：查看并导出实时链路、动作触发、离线视频和参考图流程。
- **全局配置**：配置 Vidu、Qwen、LLM、MiniMax 的服务地址、模型和 API Key；Key 支持团队默认与个人覆盖，接口不返回明文。

## 技术栈

- 前端：React 19、Vite、Tailwind CSS、React Router、TanStack Query、aliyun-rtc-sdk
- 后端：NestJS 10、TypeScript、Drizzle ORM
- 数据库：PostgreSQL
- 实时链路：浏览器直连 Qwen WebRTC、Vidu 信令 WebSocket、ARTC；服务端只处理 HTTP 请求，不转发音频帧

## 快速开始

环境要求：Node.js `>= 22.18.0`、npm `>= 10`。

```bash
npm install
npm run dev
```

常用命令：

```bash
npm run build        # 生产构建
npm run start        # 生产启动（需先构建，建议从 dist 目录执行）
npm run type:check   # 前后端类型检查
npm run lint         # 代码检查
```

## 配置说明

首次使用需要在「全局配置」中填写第三方服务配置，包括：

- Vidu：API Key、API Host、数字人模型等
- Qwen：站点、API Key、模型、音色等
- LLM：OpenAI 兼容接口地址、API Key、模型
- MiniMax：接口地址、API Key、TTS 模型

所有 API Key 仅在服务端读取和保存，接口只返回配置状态与来源，不返回明文。用户保存的个人 Key 只覆盖当前账号，清除后回落团队默认配置。

## 项目结构

```text
server/
  modules/s2s/            # 配置、人设、动作库、Vidu/Qwen/LLM/TTS、会话
  database/               # 数据库 schema
  modules/view/           # 页面回退与平台信息注入
client/src/
  pages/                  # Omini、LLM+TTS、动作库测试、人设库、会话记录、流程架构、配置
  features/s2s/           # Vidu 信令、ARTC、Qwen RTC、喂流与引擎
  components/             # 业务组件与 UI 组件
shared/
  api.interface.ts        # 前后端共享类型与固定取值
docs/
  linux-deployment.md     # 原生 Linux 部署注意事项
```

## 原生 Linux 部署

当前项目基于妙搭全栈模板开发，依赖妙搭平台提供的登录、数据库、文件存储和页面运行时。迁移到原生 Linux 前请先阅读：

[原生 Linux 部署注意事项](docs/linux-deployment.md)

简要提醒：

- 不能直接只执行 `npm run build && npm start`，需要补齐或替换平台登录、PostgreSQL provider、文件存储和前端平台运行时。
- 站点需要 HTTPS，浏览器需要能直连 Vidu、ARTC、Qwen 的 WebSocket / WebRTC 地址。
- 生产环境应通过环境变量或密钥管理服务提供配置，不要把真实 API Key 或 `.env` 提交到仓库。
- Vidu 会话按场计费，挂断、页面卸载和异常断开时都需要正确发送挂断信号并释放 ARTC。

## 相关项目

- 原始桥接方案参考：`backearth1/vidu-doubao-duplex`
