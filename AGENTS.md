# S2S测试

实时语音（Speech-to-Speech）体验台：Qwen-Omni Realtime 负责听与说，Vidu 组件版数字人负责演。源自 `backearth1/vidu-doubao-duplex` 的桥接方案，在妙搭内改为浏览器直连实时链路。

## 架构

- 前端：React 19 + Vite。提供两个体验台：Omini（浏览器采集麦克风 → WebRTC 直连 Qwen-Omni，Qwen 24k PCM 经浏览器按 48B/ms 定速喂给 Vidu 组件 WS）与 LLM+TTS（纯文字输入 → 服务端代理 abliterated-model OpenAI 兼容对话 → MiniMax t2a_v2 合成 24k s16le PCM → 本地播放并喂给 Vidu）；两者均由 ARTC 拉流显示数字人。
- 后端：NestJS，只提供 HTTP。持有 Vidu / DashScope / LLM / MiniMax 密钥，代理 Qwen WebRTC 的 SDP 交换、LLM chat/completions 与 MiniMax TTS 合成，创建 Vidu 会话，返回一次性 `client_secret` 与 ARTC 凭证，持久化配置与会话记录。LLM 请求固定携带 `reasoning_effort:"none"` 关闭推理；MiniMax TTS 固定 `speech-2.8-turbo`、`pcm`/24000Hz/单声道、`output_format:"hex"`，后端解码为 base64 PCM 返回。
- 平台不支持服务端 WebSocket/SSE，因此实时链路全部在浏览器侧完成，服务端不转发音频帧。
- 引擎：Qwen-Omni Realtime（WebRTC，主），默认 `qwen3.5-omni-flash-realtime`。站点可选 QwenCloud 国际站（`{region}.maas.qwencloudapi.com`，仅需 API Key）或阿里云百炼（`{workspace}.{region}.maas.aliyuncs.com`，需要业务空间 ID）。Doubao 全双工 / GPT Live 需要常驻 WS 桥接，当前环境仅展示能力说明，不可选。
- 舞台按 ARTC 实际视频宽高自适应：体验台左侧舞台竖屏贴顶贴底占满视口高度，按视频宽高比自动计算宽度，不裁切；形象封面用 contain 完整显示。
- 摄像头：默认关闭，不申请权限；会话中打开后通过已协商的 WebRTC 视频轨作为 Qwen 视频输入，关闭时替换为空轨，不重建会话；本地画面以镜像小窗显示在舞台右上角。视频输入没有单独的开启布尔参数，WebRTC 靠视频轨传输；qwen3.8 额外在 `session.update` 传 `video.input.representation_compact='normal'`，摄像头轨在 `session.updated` 后挂载。
- 背景音乐：仅在前端播放层叠加，不混入送给 Vidu 的音频，也不进入 Qwen 识别链路。体验台底部控制栏提供「背景音乐」开关（仅会话进行中可用），开启后由 WebAudio 生成轻量氛围 BGM 并循环播放，会话挂断自动停止；数字人或用户说话时自动压低 BGM 音量。
- 空闲动作配置：人设编辑只维护动作清单 `idleMotions`（每行一条，1~200 字，最多 50 条）；全局配置「空闲动作」统一控制 `idleMotionEnabled`、`idleMotionSource`（default/custom/mixed，默认 custom）、`idleMotionInterval`（`idle_motion.scheduling.motion_interval`，5~60 秒，默认 10）与 `idleMotionRestAfter`（`rest_after_motion`，1~60 秒，默认 5）。创建会话时按全局 source + 人设清单组装：default 只用平台默认；custom/mixed 带 `recommend:"random"` + 人设 `motions`，人设清单为空时自动回落 default；关闭时下发 `idle_motion:{ enabled:false }`。动作库测试（avatar-live）未传空闲配置时仍不下发 `idle_motion`。Omini 与 LLM+TTS 均生效。
- Omini 动作续答防重复：Qwen 可能在同一个 response 里同时返回语音/文本和 function call。`responseSpoken` 在 `response.created` 重置，收到文本/转写 delta 或 done 时置 true；`response.done` 仅在 `pendingResponseCreate` 为 true 且本 response 没有语音/文本输出时才发送 `response.create`。已有播报输出时跳过 function call 后的续答，避免数字人重复播报与通话记录出现两条 assistant；纯 tool call response 仍正常续答。
- 动作主链：Qwen function call `perform_action` → 动作队列 → `ViduSignaling.sendAction` → Vidu 信令 `type=9`。动作只由 function call 触发，已移除按用户文本意图兜底；`perform_action` 始终注册，工具描述取人设 `intentActionDescription`（空则回落 `S2S_DEFAULT_INTENT_ACTION_DESCRIPTION`），参数只有 `description`；动作库为独立工具 `trigger_action_library(rule_index)`，离线视频 `play_offline_video(video_index)`、参考图 `trigger_reference_image(rule_index)` 也各自独立，FC 定义保持简单，不把多模式合并进 `perform_action`。人设规则/触发条件写在 `instructions` 中，由模型决定何时调用哪个工具。每轮必须且只能调用一个动作工具（普通回复 `perform_action`，命中动作库规则 `trigger_action_library`，二选一）；`turnActionTriggered` 约束两者每轮最多执行一个动作；离线视频、参考图不共享动作锁，可同轮同时下发。纯口播动作提示「口播动作已拦截」；本地待机随机动作已移除。
- LLM+TTS 体验台：独立页 `/llm-tts`（导航名 `LLM+TTS`），原体验台 `/` 导航名 `Omini`。新引擎 `LlmTtsSessionEngine` 不申请麦克风/摄像头，仅文字输入；`POST /api/s2s/sessions`（`engine:"llm-tts"`）返回 `llm` 配置与 `tts` 音色配置，`POST /api/s2s/llm/chat` 以 OpenAI 兼容格式调用 `abliterated-model`（固定 `reasoning_effort:"none"`，实测 reasoningTokens=0）并支持 tools 循环，`POST /api/s2s/tts/synthesize` 调 MiniMax `speech-2.8-turbo` 返回 24k 单声道 s16le PCM base64。前端本地 AudioBuffer 播放同时经 `PcmFeeder` 喂 Vidu；不向 Vidu 发送 type=10，交互日志由前端 transcript 展示真实回复文本；FC 结果返回后立即下发 type9 动作，不等 Omini 音频 / 首句；动作/离线视频/动作库/参考图工具逻辑与 Omini 一致，字幕、链路、动作测试、背景音乐、会话记录复用原组件。人设 `minimaxVoiceId` 为空时 LLM+TTS 开始前检查提示待配置且后端创建会话返回 400。LLM+TTS 不在本地播放 TTS 声音，只把 PCM 经 `PcmFeeder` 喂给 Vidu，声音统一由 ARTC 主舞台视频输出（不要静音主舞台）；Omini 同样靠 ARTC 出声。LLM+TTS 使用独立的强制工具调用提示；若模型某轮直接返回纯文本未调用动作工具，前端自动追加一次 `toolChoice:"required"` 的动作工具重试（仅 perform_action / trigger_action_library），再使用原回复文本播报。
- 动作库测试：独立页 `/action-test`，左侧管理 `s2s_action_library` / `s2s_action`（新建/重命名/删除动作库，添加/编辑/删除动作，按行批量导入并跳过重复）；右侧选择形象 ID 与 Vidu 模型（S2 / S3，页面默认 S2，开始前可切换）后调用 `POST /api/s2s/avatar-live` 创建纯 Vidu 会话，不接 Qwen、麦克风与音频，仅通过 `ActionTestEngine` 下发 `type=9`，开始会话默认关闭自动下发，需手动点击「开启自动」后按可调间隔（默认 5 秒）循环发送；支持开启/暂停自动、下发下一条，以及点击任意动作行的「下发」按钮立即发送该条（手动发送后游标移到该条下一位并重置自动计时）；页面卸载或挂断时必须发 `type=5` 并释放 ARTC。动作测试内复用 `ReferenceImagesDialog` 选择并保存 S3 参考图（弹窗仅选择/保存，不下发），并内置「参考图图集」（表 `s2s_reference_image` + `/api/s2s/reference-images`）：图片通过 `dataloom.storage` 上传到应用存储，保存 `bucketId/filePath` 并由服务端签名预览地址；弹窗中点击图集缩略图即可切换，本地新上传的图片自动加入图集，可删除图集图片并同步清理存储文件；`GET /api/s2s/reference-images/:id/data` 返回 data URI 供 Vidu 使用。直播中由页面控制栏「下发参考图」按钮手动下发（`type=11` `prompt_operation`），「清除参考图」按钮发送 `op_type=remove` 并清空页面已保存选择（不清图集）；控制台另有「手动输入动作命令」输入框与「手动下发动作」按钮，输入任意文本后按回车或点按钮直接发送 `type=9`，不依赖动作库、不移动动作库游标，并写入下发记录；处理期间跳过自动动作与手动下发，完成后在「下发记录」写入「图片」事件，下一次动作在参考图生效后执行。直播测试期间，动作库列表把当前高亮动作置顶并在每次切换时滚动回列表顶部（编号仍按原顺序显示）；置顶的当前动作可打「好 / 不好」标签（再次点击取消），评价持久化在 `s2s_action.evaluation` / `evaluatedAt`，停止后动作卡片继续显示评价徽标。
- S3 参考图：动作库测试页仍通过「参考图」弹窗从图集选择并保存衣服 / 手持物品 / 背景各一张（PNG/JPG/WebP，合计 ≤16MB），直播中由控制栏「下发参考图」「清除参考图」手动操作；体验台不再提供参考图选择、下发或清除入口，所有预设参考图改由人设的参考图触发规则决定。图片以 data URI 通过 Vidu 信令 `type=11` 的 `prompt_operation` 下发（`op_type=switch`，`kind=garment|object|background`；清空用 `op_type=remove` + `image_id`）；每张图带 `images[].user_text` 跟随指令，默认按类型预填（衣服：换上参考图中的服装 / 手持物品：拿起并展示参考图中的物品 / 背景：把背景换成参考图中的背景），可编辑或清空（清空则不传 `user_text`）；只改指令也会重新下发。仅在 `conn_init` 成功后发送，等待 `type=12` ack 与 `type=104`（`source=prompt_operation`）最终结果。动作测试清除参考图通过 `applyReferenceImages([])` 发送 `op_type=remove`（携带已生效参考图的 `image_id`）并清空页面已保存选择。
- 不向 Vidu 发送 `type=10`；Omini 交互日志通过 `audio_transcript.delta/done` 与 `response.done` 输出文本兜底显示真实回复，`audio_transcript.done` 读取 `transcript` 字段，`response.done` 无文本/FC/音频时记日志并提示。动作只看 `type=9`，FC 结果返回后立即下发 type9，不等 Omini 音频或首句。Prompt 用通用措辞禁止工具调用语法、函数名、参数 JSON 进入语音，不写出具体标签名以免诱导；模型若仍把 `<invoke>`/`<tool_call>` 写进语音转写，引擎仅做止损：打断该轮音频、尽量屏蔽后续朗读、从字幕剔除并按解析出的工具补发 type9；已播出的前缀无法撤回，根治靠简单 FC schema + instructions 规则。
- Vidu 信令 1006 自动重连：`ViduSignaling` 在会话进行中收到 1006 后，以 10 秒窗口、约 1 秒间隔用新 `conn_id` 重新建连并 `conn_init`；重连期间保持 ARTC/Qwen 会话并提示「信令重连中」，不清空 `PcmFeeder` 待发队列；重连成功后 `restartPacing` 恢复实时节奏继续喂流，避免断线窗口内模型/TTS 音频被丢弃导致无声；超时失败或非 1006 才走原有 `onClosed` 收尾；`TYPE_FORCE_HANGUP` 与主动挂断不重连。断连现场（`disconnectedAt`、`disconnectCode`、在线/页面可见性、连接时长与收发消息时间、重连次数/结果）写入 `s2s_session.metrics`（JSONB，无新列）；每次重连尝试另写 `metrics.reconnectAttemptDetails`（`attempt`、`outcome`、`elapsedMs`、`openElapsedMs`、`closeCode/wasClean/readyState`、`ackCode`、在线/可见性），并 `logger` 输出，用于区分连接阶段失败（`connect_timeout/connect_error/connect_close`，需结合 Network/HAR 的 `net::ERR_*` 判断 DNS/TLS/TCP）与已到网关的 `conn_init` 失败；浏览器 WS 不能观察 Ping/Pong，仅记录 `onclose` 时快照。
- 凭证采用「默认 + 个人覆盖」：`s2s_config` 的 `config_scope='default'` 行保存团队默认 Key；用户保存自己的 Key 时写入同表 `config_scope='user:<用户ID或哈希>` 行，读取时个人覆盖优先、否则回落默认。非 Key 配置仍写默认行，所有 S2S 接口按 `req.userContext.userId` 取生效配置。
- Vidu 形象列表 `GET /live/v1/avatars` 的封面字段是 `image_uri`（签名 URL，约 24h 有效），不是 `cover_url`；后端映射到 `S2SAvatar.coverUrl`。配置页缩略图四列，加载中显示名字首字，失败回退首字。
- 前端动作可见性：收到 `perform_action` 时在对话框插入 `tone:'action'` 的「来自 FC · 描述」；`type=9` 发送成功后再插入「type=9 已下发 · 描述」；纯口播动作显示「口播动作已拦截」。不要拿 type10 解释动作。Omini 的 `response.done` 会记录 outputTypes、文本、FC 与音频字节数，便于排查无声轮次。
- 人设库：`s2s_persona` 保存每条人设的 `name`、`avatarId/avatarLabel`、`voice`、`minimaxVoiceId`、`idleMotions`（JSONB 字符串数组，只维护 Vidu `idle_motion` 动作清单，每行一条手动输入；开关、间隔、动作后休息在全局配置）、`persona`、`intentActionEnabled` / `intentActionDescription`（动作 FC 始终开启；表单「动作 FC（perform_action）」区块，描述为空回落默认），以及可选的 `offlineVideos` 数组（JSONB：`{ triggerCondition, bucketId, filePath, fileName }[]`，支持多组触发条件+视频；前端 `dataloom.storage` 串行上传 MP4/MOV/WebM ≤100MB，替换时复用原 `filePath` upsert）、`actionLibraryRules` 数组（JSONB：`{ triggerCondition, actionLibraryId }[]`，触发条件写入 instructions，动作库由独立 `trigger_action_library(rule_index)` FC 下发；人设表单中按「触发条件 + 动作库」配置，展示卡片显示动作库名称与触发条件）和 `referenceImageRules` 数组（JSONB：`{ triggerCondition, kind, referenceImageIds }[]`，字段 `reference_image_rules`，`kind=garment|object|background` 对应衣服 / 手持物品 / 背景；人设表单按三类分组配置，每个分类只展示该分类参考图，衣服 / 背景可多选、手持物品仅单选；展示卡片显示参考图类型、文件名或数量与触发条件）；人设编辑弹窗的形象选择默认只展示已选形象，点击「展开形象库」才显示网格并选择，选中后自动收起；新建人设时自动从形象库随机预选一个形象。体验台默认选中人设列表第一项，选择人设后本场只使用该人设的形象（缺少名称时用该人设形象 ID）、音色、人设文本与触发规则，不再回退全局配置；人设不存在会报错。温度、每轮动作 function 上限与喂流等继续读 `s2s_config`。全局设置不再展示「默认人设」「默认数字人形象」「默认数字人模型」和「允许模型触发动作」开关；每轮动作 function 上限固定 1 次，对应每轮必须且只能调用 `perform_action` 或 `trigger_action_library` 其中一个动作工具。人设下拉也不再提供「全局默认」选项。
- 动作库触发：会话启动时服务端按人设 `actionLibraryRules` 批量读取对应动作库及动作（跳过已删除或空动作库），把规则快照（`{ triggerCondition, libraryId, libraryName, actions }[]`）随会话响应返回，并注册独立工具 `trigger_action_library(rule_index)`，触发条件列在 `instructions`。命中后浏览器按编号随机选一条动作走 `queueAction` 发 `type=9`，记录「动作库已触发」与「type=9 已下发」；与 `perform_action` 共用单轮动作锁，不与离线视频、参考图互斥，重复触发只执行一次。动作库规则要求动作 FC 始终有效。
- 参考图触发：会话启动时服务端按人设 `referenceImageRules` 批量读取 `s2s_reference_image`（跳过已删除参考图；旧版缺少 kind 的规则按被引用图片自身分类推导，规则分类与图片实际分类不一致或图片分类非法的候选图跳过并记告警），把规则快照（`{ triggerCondition, kind, images: { imageId, fileName, sizeBytes, userText }[] }[]`）随会话响应返回，并注册 `trigger_reference_image(rule_index)` FC（入参 `rule_index` 从 1 开始的规则编号），instructions 列出全部触发条件；命中后浏览器从该规则 `images` 中随机选一张，按 `imageId` 调 `GET /api/s2s/reference-images/:id/data` 取 data URI（会话内按 imageId 缓存），经 `applyReferenceImages` 走 Vidu 信令 `type=11` `prompt_operation`，等待 `type=12`/`type=104` 完成；不占用动作锁、不清空动作队列，可与动作 FC、离线视频同轮同时下发，重复触发只执行一次。
- 离线视频触发：会话启动时服务端为每条离线视频签 6 小时 http(s) URL，Qwen 注册 `play_offline_video` FC（入参 `video_index` 从 1 开始的规则编号）并在 instructions 列出全部触发条件；命中后浏览器按编号取对应 URL，发 Vidu 信令 `type=16 switch_avatar`（`avatar_id` + `switch_videos:[url]`）播放离线视频，结果帧 `type=104` 统一回 `source=switch_avatar`；不占用动作锁、不清空动作队列，可与动作 FC、参考图同轮同时下发。
- 体验台顶部只保留人设选择（展示形象缩略图与名称，形象库不可用时回退名称首字）、模型切换（S2 / S3，页面默认 S2）与开始/挂断按钮，不展示当前配置摘要，也不提供参考图选择/下发/清除入口；全局配置、人设库、会话记录从左侧栏进入。数字人模型不再存入全局配置，全局配置也不再提供默认模型项；创建会话与动作测试时，前端必须把页面当前选中的 `viduModel` 显式传给后端，`/api/s2s/sessions` 与 `/api/s2s/avatar-live` 强制校验该字段，后端直接传给 `/live/s_avatar/component` 的 `model`，不读取配置、不回退其他模型。形象、人设文本、音色由人设库提供，其余参数读全局配置。底部输入区同时提供「文字提问」与「动作测试」，动作测试直接调用 `sendActionTest` 发 `type=9`，不经过模型。
- Qwen WebRTC `session.update` 必须使用顶层 `input_audio_format` / `output_audio_format`（QwenCloud 为 `pcm`），不能套 OpenAI 的嵌套 `audio.input.format`；否则整个 update（含 `tools`）可能不生效。`session.updated` 会回显已注册工具。模型温度设为 `0.2`，降低工具调用的随机性。
- 语音与音色配置集中在前端 `VoiceSettingsSection`：系统音色取 `shared/api.interface.ts` 的 `QWEN_SYSTEM_VOICES`（仅包含 Qwen 实时模型支持的 47 个音色），复刻音色从 Qwen `qwen-voice-enrollment` 的 `list` 动作读取；配置项 `qwenVoice` 存音色 ID。试听走独立 `POST /api/s2s/voices/preview-sdp`，浏览器建立 recvonly WebRTC，`turn_detection:null`，不创建 Vidu 会话。`Sunny`、`Dylan`、`Eric`、`Peter`、`Joseph Chen`、`Marcus`、`Li`、`Rocky`、`Kiki` 仅支持非实时语音合成，不能用于实时会话；保存配置/人设与创建会话时服务端直接拒绝，不做自动回退。
- 音色复刻：客户端上传参考音频后把 `bucketId + filePath` 交后端，后端用 `FileService.from(bucketId).createSignedUrl` 换成临时 URL，再调用 Qwen `qwen-voice-enrollment` 的 `create`。当前 Qwen Key 若无该模型权限会返回 403，音色列表仍返回系统音色并附可操作的开通提示，复刻请求返回 502 对应文案。
- 动作提示词：`perform_action` 始终注册，工具描述与 intent 动作规则直接使用人设 `intentActionDescription`，动作口播禁令放在人设之后；instructions 写触发条件与调用时机，明确每轮必须先调用动作工具（普通回复 `perform_action`，命中动作库规则 `trigger_action_library`）、动作只能通过对应工具调用、不要朗读工具名或参数 JSON；`perform_action` 工具描述带「每轮普通回复都必须调用一次」前缀且只保留 `description` 参数，动作库/离线视频/参考图各自使用独立简单 FC，不再出现 `mode=intent`/`mode=library` 合并写法，也不要拿 `<invoke>` 等标签举例以免诱导模型；function call 解析同时兜底 `response.function_call_arguments.done`、`response.output_item.done` 和 `response.done.response.output`。
- Vidu 模型：体验台与动作测试页各自默认选中 `vidu-s2`；切换后请求显式携带所选模型；后端要求 `viduModel` 必填且只接受 `vidu-s2` / `vidu-s3`，按请求值原样使用，不设默认值、不读取配置、不回退其他模型。

## 目录

- `server/modules/s2s/`：配置、人设库、动作库、Vidu 客户端、Qwen SDP、LLM/TTS 代理（`llm-tts.service.ts`）、会话记录、自检接口。
- `client/src/features/s2s/`：Vidu 信令 WS、ARTC、Qwen RTC、音频喂流、动作与字幕、动作库测试引擎、LLM+TTS 引擎（`llm-tts-engine.ts`）。
- `client/src/pages/Console|LlmTts|ActionTest|Personas|Sessions|Architecture|Settings/`：Omini 体验台 / LLM+TTS 体验台 / 动作库测试 / 人设库 / 会话记录 / 流程架构 / 配置。
- `client/src/features/architecture/`：流程架构页的数据、SVG 交互流程图与 HTML/Markdown/SVG 导出；人设节点按通用动作/特殊动作库、离线视频/参考图分组并展示图片/视频缩略图，Vidu 节点只保留分组与节点标题，形象图连线到 Vidu。人设列表接口为离线视频返回 `videoUrl` 供缩略图取帧。
- `client/src/components/action-test/`：动作库管理面板、动作编辑/导入/新建动作库弹窗、Avatar Live 测试控制台。
- `shared/api.interface.ts`：前后端契约。

## 关键约束

- 密钥只在服务端读取，接口只返回是否配置及来源（默认 / 自己的），永不回传明文。默认 Key 对所有登录用户生效；用户保存自己的 Key 只覆盖当前账号，清除后恢复默认。
- 所有 `/api/s2s/*` 接口需要登录（`@NeedLogin()`）。
- Vidu 会话按场计费：开始前必须确认，挂断时必须向 Vidu 发 type5 并释放 ARTC。
- 数据库表：`s2s_config`（单行配置，含 `llm_api_key/llm_base_url/llm_model/minimax_api_key/minimax_base_url/minimax_tts_model` 与空闲动作 `idle_motion_enabled/idle_motion_source/idle_motion_interval/idle_motion_rest_after`，Key 支持个人覆盖）、`s2s_persona`（人设库，含 `minimax_voice_id`、`idle_motions`）、`s2s_session`（会话、转录、指标，`engine` 可为 `qwen` / `llm-tts`）、`s2s_action_library`（动作库）、`s2s_action`（动作，随动作库级联删除）、`s2s_reference_image`（动作测试参考图图集）。
- 接口：`POST /api/s2s/llm/chat`（转发 OpenAI 兼容 chat/completions，支持 tools/function calling，固定 `reasoning_effort:"none"`）、`POST /api/s2s/tts/synthesize`（转发 MiniMax `/t2a_v2`，返回 base64 PCM）、`POST /api/s2s/config/test` 支持 `llm` / `tts`。

## 设计规范

### 场景约束

- 产品定位：售前与技术支持用它验证「实时语音 + 数字人」链路，用起来像试音间里的监听席，而不是又一个后台表格。
- 应用类型：业务工具；判定理由：多人协作、长期积累会话记录、需要一眼看清链路状态。
- 使用者与场合：售前 / 技术支持，在笔记本或投屏上做演示与排障，长时间盯字幕与状态灯。
- 视觉主角：数字人画面与链路状态；页面其余部分围绕这两者服务。
- 信息密度：高；一屏内同时看到画面、字幕、链路指标与关键操作。
- 页面结构：全局左侧栏（Omini / LLM+TTS / 动作库测试 / 人设库 / 会话记录 / 流程架构 / 全局配置）；模块需要频繁切换，且演示时需快速跳配置。
- 工作面板：两个体验台左侧均为贴顶贴底的全高竖屏舞台；右侧工作区自上而下为人设选择/模型切换/开始挂断栏、「字幕 / 链路」面板、底部控制区，不放标题、状态和只读配置摘要，把高度留给舞台与字幕。Omini 支持麦克风、摄像头与文字输入；LLM+TTS 仅支持文字输入，不展示麦克风电平与摄像头开关，其余（字幕、链路、动作测试、背景音乐、动作/离线视频/动作库/参考图触发、会话记录）与 Omini 一致。动作库测试同样左侧为贴顶贴底全高竖屏舞台；右侧上方为形象/模型/间隔/会话与参考图、动作下发控制，下方下发记录与动作库并排（下发记录紧邻舞台 320px，动作库在右侧自适应），便于对照指令与画面。
- 用户风格原话：无。
- 应用身份：不展示平台品牌；界面只出现产品名「S2S测试」。理由：单一内部测试工具，产品名即任务名。

### 视觉方向：试音间 · 信号绿

（方向名仅供开发内部使用，不得出现在界面文案中）

| 项 | 取值 | 用途 | 出处 |
|---|---|---|---|
| 背景 | hsl(40 12% 6%) | 页面底色 | 录音棚暖灰墙面 |
| 正文 | hsl(40 28% 94%) | 文字 | 调音台丝印白 |
| 主色 | hsl(152 58% 45%) | 开始/挂断外的关键操作、选中、链路正常 | 调音台信号绿 |
| 强调色 | hsl(36 92% 57%) | 进行中、动作事件、需要注意 | 直播 tally 灯 |
| 边框 | hsl(40 8% 19%) | 分隔线、输入框 | 机架金属边 |
| 语义色 | live hsl(4 74% 58%) / ok hsl(152 58% 45%) / warn hsl(36 92% 57%) / idle hsl(40 8% 52%) | 状态标签 | |
| 字体 | 标题 Space Grotesk + Noto Sans SC / 正文 Noto Sans SC / 数字 JetBrains Mono | | |
| 圆角 | 10px（派生 sm 6 / md 8 / lg 10 / xl 14） | | |
| 阴影 | 卡片轻阴影，浮层中阴影 | | |
| 图标线宽 | 1.6px | 全应用统一 | |
| 字号阶梯 | 11 / 12 / 13 / 14 / 18 / 24px | 辅助 / 表格 / 正文 / 小标题 / 区块标题 / 页标题 | |
| 点睛样式 | 麦克风电平条与信号条：3px 竖条实时反映音量/连接 | 只在舞台与预检出现 | |
| 动效 | 入场 rise 0.35s / tab 与抽屉淡入 0.2s / 悬停变化底色+边框 | 尊重 reduced-motion | |
| 配图风格 | 无；舞台为空时仅保留信号波纹图标 | | |

### 间距

- 页面内边距桌面 24px、移动 16px；卡片内边距 20px；栅格间距 16px；表单行距 16px。
- 并列元素统一用 `gap`；父容器已有内边距时子容器不叠加。

### 页面实现约束

- 只用 `tailwind-theme.css` 变量与 `index.css` 全局类，禁止写死色值；状态色用 `--status-*`。
- 金额、时长、计数加 `.tnum`；页标题用 `.font-display`。
- 悬停至少变化两样（底色、边框或阴影）；列表行悬停只加深底色；选中态有主色左边框或浅底。
- 数字人舞台内不放常驻文字或声音浮层（LIVE、模型/形象/音色、时长/喂流/动作、麦克风电平）；麦克风电平与摄像头开关放在底部控制栏，舞台只保留必要的加载、点击播放和错误提示。
- 右侧字幕/链路面板随工作区高度自适应，内容在面板内滚动，不随消息数量增长撑高页面。
- 页面切换、抽屉、弹窗有 0.15–0.3s 过渡。

### 配图清单

- 无。
