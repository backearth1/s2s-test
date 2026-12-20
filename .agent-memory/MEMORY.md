# 项目记忆

## 平台限制下的实时语音架构（S2S测试）

- 妙搭 NestJS 不支持服务端 WebSocket/SSE，实时 S2S 必须浏览器直连：服务端只做 HTTP（Vidu 会话创建、Qwen WebRTC SDP 代理、ARTC 凭证下发）。
- 密钥只在服务端；Vidu 浏览器喂流用创建响应里的 `client_secret` 查询参数，Qwen 走 WebRTC（需要业务空间 ID，服务端 WS 传输在本平台不可用）。
- Key 采用「默认 + 个人覆盖」：`s2s_config` 的 `config_scope='default'` 行是团队默认，用户自己的 Key 写同表 `config_scope='user:<userId/哈希>'` 行；`getRow(userId)` 合并时个人非空优先，`clear*ApiKey` 只清个人覆盖并回落默认。所有 S2S 路由都要把 `req.userContext.userId` 传进去。

## LLM + MiniMax TTS 体验台

- 现象：LLM+TTS 播放两遍声音，但会话记录只有一条回复。根因：本地 `playPcm` 用 AudioBuffer 播放一次 TTS，同时把同一段 PCM 喂给 Vidu，ARTC 主舞台 `<video>` 又把数字人回传音频放出来。修复：保留 ARTC 主舞台视频声音（不要静音），删除 `llm-tts-engine.ts` 里的本地 AudioContext/AudioBuffer 播放，只给 `PcmFeeder` 喂流；`speaking` 状态仍按 TTS 时长定时收尾。
- 页面 `/llm-tts`（导航名 `LLM+TTS`），原体验台 `/` 导航名改为 `Omini`；两页复用 Vidu 会话、ARTC、动作/离线视频/动作库/参考图工具与 `SessionPanel`/`SessionControls`（`mode="llm-tts"`、`textOnly`），新引擎 `LlmTtsSessionEngine` 不申请麦克风/摄像头，只接受文字输入。
- 服务端：`POST /api/s2s/sessions` 支持 `engine:"llm-tts"`，返回 `llm`（model/instructions/tools/temperature）与 `tts`（model/voiceId/sampleRate）；`POST /api/s2s/llm/chat` 转发 `${llmBaseUrl}/chat/completions`，固定带 `reasoning_effort:"none"`（实测 `reasoningTokens:0`），支持 OpenAI tools 循环；`POST /api/s2s/tts/synthesize` 转发 MiniMax `${minimaxBaseUrl}/t2a_v2`，固定 `speech-2.8-turbo`、`pcm`/24000Hz/单声道/`output_format:"hex"`，后端解码 hex 返回 base64 PCM。
- 配置表 `s2s_config` 新增 `llm_api_key/llm_base_url/llm_model/minimax_api_key/minimax_base_url/minimax_tts_model`（Key 仍走默认+个人覆盖）；`s2s_persona` 新增 `minimax_voice_id`（人设编辑手动填写，LLM+TTS 启动前必填，为空返回 400）。
- 新引擎工具循环最多 4 轮；TTS PCM 本地用 AudioBuffer 播放同时 push 给 `PcmFeeder` 喂 Vidu；不向 Vidu 发 type10，交互日志由前端 transcript 显示真实回复；FC 结果返回后立即下发 type9（不等音频/首句）；打断/挂断清播放源、feeder 并给 Vidu 发 type7。
- 坑：MiniMax 当前 `/v1/t2a_v2` 只认 `Authorization: Bearer <API Key>`（接口密钥页的密钥字符串）；19 位纯数字是 GroupId，直接当 Key 会返回 `login fail: Please carry the API secret key in the 'Authorization' field`。

## 人设空闲状态动作库（Vidu idle_motion）

- 人设只维护动作清单：`s2s_persona.idle_motions` JSONB `string[]`，人设编辑「空闲状态动作库」按每行一条解析（1~200 字、最多 50 条，`parseIdleMotionLines` 校验）。
- 所有空闲动作参数在全局配置：`s2s_config.idle_motion_enabled/idle_motion_source/idle_motion_interval/idle_motion_rest_after`（默认 true / custom / 10 / 5，source 支持 default/custom/mixed，范围 interval 5~60、rest 1~60）；`GET/PUT /api/s2s/config` 读写 `idleMotionEnabled/idleMotionSource/idleMotionInterval/idleMotionRestAfter`。
- 创建会话时 controller 把人设 `idleMotions` + 全局四项传给 `ViduService.createComponent`；关闭下发 `idle_motion:{enabled:false}`；default 下发 `{enabled:true,source:'default',scheduling}`；custom/mixed 且有清单下发 `{enabled:true,source,recommend:'random',motions,scheduling}`；custom/mixed 但清单为空自动回落 default。动作库测试（avatar-live）未传空闲配置时不下发 `idle_motion`。
- 文档：`idle_motion` 创建时写入，会话中不可热更新；`source=custom` 只用请求列表、`mixed` 合并、`default` 平台默认；`motions[].content` 必填 1~200 字，`motion_interval` 范围 5~60s 默认 10，`rest_after_motion` 1~60s 默认 5。

## Vidu 组件版数字人接入

- `POST /live/s_avatar/component`：body 需 `avatar_id` + `managed_rtc:{provider:'artc'}` + `moderation:'disabled'`；响应取 `live.id`、`client_secret`、`rtc`（或 `managed_rtc`），`render_uid` 用于 ARTC 订阅画面。
- 浏览器 WS：`wss://{host}/live/v1/external-lives/{live_id}/stream?conn_id=&client_secret=`；`conn_init` 为 type1，音频 s16le/24k 按 48B/ms 喂，type7 打断、type9 动作、type5 挂断。
- Vidu 信令 1006 自动重连：会话进行中 `ViduSignaling` 收到 1006 后在 10 秒窗口内用新 `conn_id` 重连并重新 `conn_init`，期间清空音频 feeder、保持 ARTC/Qwen；成功提示已重连，超时失败或非 1006 才 `onClosed` 收尾；`TYPE_FORCE_HANGUP` 与主动挂断不重连。断连现场写入 `s2s_session.metrics`（`disconnectedAt`、`disconnectCode`、在线/页面可见性、连接/收发时间、重连次数/结果；JSONB 无新列）。浏览器无法观察 Ping/Pong，仅记录 `onclose` 快照；每次重连尝试另记 `metrics.reconnectAttemptDetails`（outcome/elapsedMs/openElapsedMs/closeCode/wasClean/readyState/ackCode），可区分连接阶段失败与 `conn_init` 失败，DNS/TLS/TCP 细分仍需对照 Network/HAR 的 `net::ERR_*`。
- S3 参考图：仅 `vidu-s3` 支持，`conn_init` 成功后才可发 `type=11` `prompt_operation`（`op_type=switch`，1~3 张；`images[]` 带 `image_uri` data URI + `image_id` + `kind=garment|object|background` + 可选 `user_text`；清空用 `op_type=remove` + `image_id`）。回执 `type=12` ack，最终结果 `type=104`（`payload.msg.source=prompt_operation`，`success`）；体验台限制三类各一张、合计 16MB。
- `images[].user_text` 为随参考图下发的文本指令：弹窗按类型预填默认值（衣服「换上参考图中的服装」、手持物品「拿起并展示参考图中的物品」、背景「把背景换成参考图中的背景」），可编辑/清空；清空不传字段；比较参考图是否变化时把 user_text 算进 key，只改指令也会发 switch。
- ARTC 用 npm `aliyun-rtc-sdk` 动态 import；`interactive_live` + `live` 角色，`setRemoteViewConfig` 绑定 `render_uid`。

## 动作库测试

- 表 `s2s_action_library` / `s2s_action`（library_id 外键级联删除）；接口 `/api/s2s/action-libraries*`（`PATCH /action-libraries/:id` 重命名，重名 409）、`/api/s2s/avatar-live`（仅创建 Vidu 会话，不要求 Qwen）。动作库重命名入口在列表行与选中库头部（铅笔按钮），复用 `LibraryCreateDialog` 的 rename 模式。
- `ActionTestEngine` 不接麦克风、音频、Qwen 与 type10，只连 Vidu WS + ARTC；开始会话默认关闭自动下发（`autoDispatch: false`），需手动点击「开启自动」后按可调间隔（默认 5s）循环发送 `type=9`；支持开启/暂停自动、下发下一条，以及点击任意动作行的「下发」立即发送该条（手动发送后游标移到下一位并重置自动计时）；页面卸载/挂断必须发 type5 并释放 ARTC。
- 动作库测试页与体验台同构：左侧贴顶贴底全高竖屏舞台（`ActionTestStage`，默认 9:16），右侧上方为形象/模型/间隔/会话及参考图、自动/手动下发控制，下方下发记录（紧邻舞台 320px）与动作库（右侧自适应）并排，便于对照指令与画面；页面标题与说明已移除，新建/刷新动作库入口在动作库面板头部。
- 动作测试与体验台顶部均可切换 Vidu 模型 S2 / S3；两页各自默认选中 `vidu-s2`，不读全局配置。创建会话/动作测试请求必须显式携带 `viduModel`，后端 DTO 必填且仅接受 `vidu-s2` / `vidu-s3`，直接传给 `/live/s_avatar/component` 的 `model`，不设默认值、不读配置、不回退其他模型；全局配置不再保存模型字段。
- 参考图交互（动作测试）：`ReferenceImagesDialog` 只负责选择并保存（「保存参考图」），弹窗内不放下发动作；动作测试控制栏保留「下发参考图」「清除参考图」按钮，仅直播中由用户观察画面后手动点击。清除调用 `applyReferenceImages([])` 让引擎发 `op_type=remove`（携带已生效 image_id）并清空页面已保存选择；开始会话不自动下发。体验台已移除选择/下发/清除参考图入口，预设参考图统一在人设里配置。
- 参考图图集（动作测试）：表 `s2s_reference_image`，接口 `/api/s2s/reference-images`（GET/POST/DELETE，另有 `/:id/data` 返回 data URI）；前端用 `dataloom.storage` 上传，存 bucketId/filePath，服务端用 `FileService.createSignedUrl` 返回 previewUrl；弹窗图集区点击即切换，本地新上传自动入图集，删除时服务端 best-effort 清理存储文件。
- 动作测试复用同一参考图流程下发 S3 参考图（type11）：直播中手动下发等待 type12/type104；`referenceBusy` 期间自动计时与手动下发都会跳过/拦截，完成后写「图片」日志，下一次动作在图片生效后执行。
- 动作测试控制台提供手动动作命令输入框（`dispatchCustomAction(content)`）：任意文本直接发 type9，不依赖动作库、不移动动作库游标，重置自动计时并写入手动下发记录。
- 动作测试直播中（`isLive`）动作库列表会把 `currentActionId` 对应的高亮动作排到首位并滚回顶部，列表编号仍保持原顺序；停止后恢复原顺序。
- 删除动作库后仍 GET 已删库 actions 404：`invalidateQueries` 默认前缀匹配会连带刷新子查询，且列表 refetch 期间自动选中 effect 会用旧数据把 selectedId 选回已删库。修复：列表 invalidate 加 `exact:true`；actionsQuery 的 enabled 要求 `!librariesQuery.isFetching` 且列表包含 selectedId；自动选中 effect 跳过 `isFetching/isError`。

## Qwen-Omni Realtime WebRTC

- 站点二选一：QwenCloud 国际站 `https://{region}.maas.qwencloudapi.com/api/v1/webrtc/realtime?model=`（仅需 API Key，无需业务空间）；阿里云百炼 `https://{workspace}.{region}.maas.aliyuncs.com/...`（需要 workspace ID）。服务端 Bearer 代理，浏览器只拿 answer SDP。
- 鉴权自检：向 WebRTC 端点 POST `v=0`，401/403 表示 Key 不被接受，400 表示鉴权通过且不会建立媒体会话。
- `session.update` 必须通过服务端下发的 `txt` DataChannel；工具结果用 `conversation.item.create` + `response.create` 续答；用户语音转写用 `qwen3-asr-flash-realtime`。
- 摄像头默认关闭；会话建立时先用隐藏 canvas 占位轨协商视频 m-line 并立即 `replaceTrack(null)`，会话中用同一 sender `replaceTrack(cameraTrack)`/`null` 开关，不重建会话。
- 动作主链：`perform_action` function call → `ViduSignaling.sendAction`（type=9，`text_msg.content`）；文本括号标签只清洗字幕，不派发动作；本地待机随机动作已移除。
- 单轮动作约束：`perform_action(description)` 与 `trigger_action_library(rule_index)` 是相互独立的简单 FC，instructions 要求每轮必须先调用其中一个（普通回复 perform_action，命中动作库 trigger_action_library），共用 `turnActionTriggered` 保证每轮最多一个动作；`play_offline_video(video_index)` / `trigger_reference_image(rule_index)` 也独立且不共享动作锁，可与动作同轮同时下发；`turnActionTriggered` 仅在 `reset`、`askText`、`input_audio_buffer.speech_started` 重置，不随 `response.created` 重置。
- 人设级 FC 注册：`perform_action` 始终注册（描述为空回落 `S2S_DEFAULT_INTENT_ACTION_DESCRIPTION`），只有 `description` 参数；`trigger_action_library` 按 `actionLibraryRules` 非空注册，`play_offline_video` / `trigger_reference_image` 按规则数组非空注册。人设触发条件与动作规则写进 `instructions`，FC 定义保持相互独立、参数简单。
- `s2s_persona` 的 `intent_action_enabled` / `intent_action_description` 保留兼容，但动作 FC 始终开启；人设编辑表单为「动作 FC（perform_action）」区块，描述为空回落默认；全局设置「每轮动作 function 上限」固定 1 次。
- 不向 Vidu 发送 type=10；Omini 交互日志用 `audio_transcript.delta/done` + `response.done` 输出文本兜底显示真实回复，`audio_transcript.done` 需读取 `transcript` 字段；动作只看 `type=9`，FC 结果返回后立即下发 type9。
- 现象：Omini 部分用户问题完全无声、交互日志没有数字人文字与 FC。根因：Vidu WS 1006 重连时 `onDisconnected/onReconnected` 清空 `PcmFeeder`，断线窗口内到达的 Qwen 音频被丢弃；同时 `audio_transcript.done` 未读取 `transcript` 字段、`response.done` 未把 output 文本回填为 assistant。修复：重连不再清空 feeder，成功后 `restartPacing()` 继续按实时节奏喂流；`response.done` 文本兜底写 assistant 并记录 outputTypes/文本/FC/音频字节；`buildMetrics` 同时发送 `fedSeconds`/`upstreamSeconds`（服务端字段名）便于诊断。
- 现象：Omini 字幕出现 `<invoke ...> {"mode":"intent",...} </invoke>` 且 `actionCount=0`，声音把 FC 文本读出来；`ba30be6` 之前正常。根因：`ba30be6` 把动作库合并进 `perform_action`，schema 变成必填 `mode` enum + `rule_index`，instructions 写入 `mode="intent"`/`"library"` 且强制每轮调用，Qwen Realtime 没有 `tool_choice`，模型改为把参数 JSON 写成 `<invoke>` 文本；在 prompt 中写 `<invoke>` 字样还会诱导模型模仿，且旧兜底只认带 `name` 的 `<invoke>` 导致 nameless 输出没走 type9。修复：恢复 `perform_action(description)`、`trigger_action_library(rule_index)`、`play_offline_video`、`trigger_reference_image` 四个相互独立的简单 FC；触发条件/调用时机只写在 instructions；不写 `mode=` 和标签示例。`extractTextToolCalls` 仅作止损并支持 nameless `<invoke>`，流式检测到标签打断音频但不能撤回已播前缀。
- 前端动作可见性：收到 `perform_action` 时插入 `tone:'action'` 的「来自 FC · 描述」；`type=9` 发送成功后再插入「type=9 已下发 · 描述」，用于区分模型发 FC 与真正下发 Vidu。
- 体验台左侧为贴顶贴底全高竖屏舞台；右侧自上而下为人设/模型/开始挂断栏、字幕链路面板、底部控制区（文字提问 +「动作测试」，动作测试直接走 `sendActionTest` 发 type9）；全局配置/人设库/会话记录走左侧栏。人设选择器展示形象缩略图，复用 `/api/s2s/avatars` 的 `coverUrl`，封面不可用时回退名称首字。
- Vidu 会话 60 秒无用户语音/文字/动作且数字人未说话时，引擎自动 `stop('idle_timeout')`：发送 type5、释放 ARTC，并提示「60 秒无交互，已自动断开」。
- 舞台上不要放 `.stage-frame::after` 这类内描边叠框，视频画面只保留外层容器边框。
- 人设编辑弹窗的表单内非提交按钮（如 AvatarPicker 的展开形象库/刷新）必须显式 `type="button"`；缺省会默认 submit 触发表单提交并关闭弹窗。
- 人设库独立表 `s2s_persona` + `/personas`：每条保存 name/avatarId/avatarLabel/voice/persona、`intentActionEnabled`/`intentActionDescription`、多组 `offlineVideos`（JSONB：triggerCondition+bucketId+filePath+fileName）、`actionLibraryRules`（JSONB：triggerCondition+actionLibraryId，字段 `action_library_rules`）及 `referenceImageRules`（JSONB：triggerCondition+kind+referenceImageIds，字段 `reference_image_rules`，kind=garment/object/background 对应衣服/手持物品/背景；表单按三类分组，衣服/背景可多选、手持物品仅单选；会话快照按规则返回 `images[]` 候选，触发时浏览器随机选一张下发）；Qwen 注册 `perform_action(description)`、`trigger_action_library(rule_index)`、`play_offline_video(video_index)` 与 `trigger_reference_image(rule_index)`，四个 FC 相互独立、参数简单；触发条件写入 instructions。动作 FC 与离线视频、参考图互不互斥，可同轮同时下发；每轮必须且只能调用 `perform_action` / `trigger_action_library` 其中一个动作工具。体验台默认选中人设列表第一项，选择人设后形象（缺名称用形象ID）/音色/人设文本/规则只取该人设，不回退全局配置；人设不存在报错。全局设置不再有全局默认人设选项，内置「小夏」已删除；温度、动作、喂流继续读 `s2s_config`（数字人模型除外）。

## Omini 回复重复播报 / 通话记录 assistant 重复

- 现象：每轮用户说话后数字人说两遍，`s2s_session.transcript` 出现两条 assistant，第二条常是第一条去掉开头语气词后的内容。
- 根因：Qwen Realtime 同一个 response 可同时产生音频/文本与 function call；`engine.ts` 在 `handleToolCall` 把 `pendingResponseCreate` 置 true，`response.done` 无条件再发 `response.create`，触发第二次完整回复。
- 修复：`S2SSessionEngine` 新增 `responseSpoken`（`response.created` 重置，收到转写/文本 delta/done 置 true，`response.done` 同时检查 `extractResponseText`）；`response.done` 与 `handleToolCall` 仅在 `!responseSpoken` 时发送 `response.create`。已有播报的 function call 只回传 `function_call_output` 不再续答；纯 tool call response 仍续答。

## Qwen 只把动作说进语音、不调用 perform_action

- 现象：对话框没有动作卡，会话 `actionCount=0`，日志无 `function call` / `type=9`，但语音字幕含“我慢慢…给你看”这类动作描述。
- 根因：模型这一轮直接口播动作，没有触发 function call；工具注册、解析与 type9 链路本身可用（历史会话有成功记录）。
- 修复：动作只由 Omni function call 触发，已删除用户文本意图兜底；`perform_action` 始终注册并强制每轮调用一次（描述为空回落默认）；prompt 在人设后追加「动作口播禁令」，纯口播仍提示「口播动作已拦截」。Qwen Realtime 没有 `tool_choice`，协议层无法强制工具调用；温度降到 0.2 降低随机性。
- Qwen Realtime `session.update` 用顶层 `input_audio_format`/`output_audio_format`（QwenCloud 为 `pcm`），不要用 OpenAI 嵌套 `audio.input.format`；格式错会导致 `tools` 整包不生效。
- 动作提示词：`perform_action` 始终注册，工具描述带「每轮普通回复都必须调用一次」前缀并与 intent 动作规则使用人设 `intentActionDescription`；instructions 写触发条件与调用时机，明确每轮必须先调用动作工具（perform_action / trigger_action_library 二选一）、不要朗读工具名或参数 JSON；`perform_action` 只有 `description`，动作库/离线视频/参考图各自独立，不合并 `mode`；解析兜底 `response.function_call_arguments.done`、`response.output_item.done`、`response.done.response.output`。
- 舞台按 ARTC `videoWidth/videoHeight` 自适应：竖屏用高度预算限制 `max-height` 并按比例收窄居中，避免 16:9 容器裁切/撑满。
- 形象封面：`GET /live/v1/avatars` 返回 `image_uri`（S3 签名 URL，24h 有效），不是 `cover_url`；未映射会导致配置页只有名字首字。前端四列缩略图，加载中/失败都保留首字占位。
- 音色：系统音色用 `QWEN_SYSTEM_VOICES`（仅 Qwen 实时支持的 47 个）；复刻才 Qwen `qwen-voice-enrollment`（`/api/v1/services/audio/tts/customization`，list/create）。试听走 `/api/s2s/voices/preview-sdp` + recvonly WebRTC，`turn_detection:null`、text/audio、`conversation.item.create` + `response.create`，不建 Vidu 会话。
- Qwen 实时音色坑：`Sunny`、`Dylan`、`Eric`、`Peter`、`Joseph Chen`、`Marcus`、`Li`、`Rocky`、`Kiki` 只在非实时 Qwen-Omni/TTS 列表，实时会话会报 `Voice 'Sunny' is not supported`；清单必须剔除，服务端在保存配置/人设和创建会话前用 `qwenRealtimeVoiceRejection` 拒绝，不做自动回退。
- 当前 QwenCloud Key 对 `qwen-voice-enrollment` 返回 `403 Model.AccessDenied`：系统音色可用，复刻需在控制台开通；列表接口降级为系统音色 + `clonedError`，复刻接口返回可操作 502 文案。
