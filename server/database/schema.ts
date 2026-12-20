/* eslint-disable */
/** auto generated, do not edit */
import { sql } from 'drizzle-orm';
import { boolean, foreignKey, index, integer, jsonb, numeric, pgTable, text, uniqueIndex, uuid, varchar, customType } from "drizzle-orm/pg-core"

export const customTimestamptz = customType<{
  data: Date;
  driverData: string;
  config: { precision?: number };
}>({
  dataType(config) {
    const precision = typeof config?.precision !== 'undefined'
      ? ` (${config.precision})`
      : '';
    return `timestamptz${precision}`;
  },
  toDriver(value: Date | string | number) {
    if (value == null) return value as any;
    if (typeof value === 'number') return new Date(value).toISOString();
    if (typeof value === 'string') return value;
    if (value instanceof Date) return value.toISOString();
    throw new Error('Invalid timestamp value');
  },
  fromDriver(value: string | Date): Date {
    if (value instanceof Date) return value;
    return new Date(value);
  },
});

export const userProfile = customType<{
  data: string;
  driverData: string;
}>({
  dataType() {
    return 'user_profile';
  },
  toDriver(value: string) {
    return sql`ROW(${value})::user_profile`;
  },
  fromDriver(value: string) {
    const [userId] = value.slice(1, -1).split(',');
    return userId.trim();
  },
});

export type FileAttachment = {
  bucket_id: string;
  file_path: string;
};

export const fileAttachment = customType<{
  data: FileAttachment;
  driverData: string;
}>({
  dataType() {
    return 'file_attachment';
  },
  toDriver(value: FileAttachment) {
    return sql`ROW(${value.bucket_id},${value.file_path})::file_attachment`;
  },
  fromDriver(value: string): FileAttachment {
    const [bucketId, filePath] = value.slice(1, -1).split(',');
    return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
  },
});

export function escapeLiteral(str: string): string {
  return "'" + str.replace(/'/g, "''") + "'";
}

export const userProfileArray = customType<{
  data: string[];
  driverData: string;
}>({
  dataType() {
    return 'user_profile[]';
  },
  toDriver(value: string[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::user_profile[]`;
    }
    const elements = value.map(id => `ROW(${escapeLiteral(id)})::user_profile`).join(',');
    return sql.raw(`ARRAY[${elements}]::user_profile[]`);
  },
  fromDriver(value: string): string[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => m.slice(1, -1).split(',')[0].trim());
  },
});

export const fileAttachmentArray = customType<{
  data: FileAttachment[];
  driverData: string;
}>({
  dataType() {
    return 'file_attachment[]';
  },
  toDriver(value: FileAttachment[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::file_attachment[]`;
    }
    const elements = value.map(f =>
      `ROW(${escapeLiteral(f.bucket_id)},${escapeLiteral(f.file_path)})::file_attachment`
    ).join(',');
    return sql.raw(`ARRAY[${elements}]::file_attachment[]`);
  },
  fromDriver(value: string): FileAttachment[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => {
      const [bucketId, filePath] = m.slice(1, -1).split(',');
      return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
    });
  },
});

export const s2sReferenceImage = pgTable("s2s_reference_image", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: varchar("kind", { length: 16 }).notNull(),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  bucketId: varchar("bucket_id", { length: 200 }).notNull(),
  filePath: text("file_path").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  userText: text("user_text").notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("s2s_reference_image_updated_idx").on(table.updatedAt),
  index("s2s_reference_image_kind_idx").on(table.kind),
]);

export const s2sAction = pgTable("s2s_action", {
  id: uuid("id").primaryKey().defaultRandom(),
  libraryId: uuid("library_id").notNull(),
  content: text("content").notNull(),
  evaluation: varchar("evaluation", { length: 16 }),
  evaluatedAt: customTimestamptz("evaluated_at", { precision: 3 }),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("s2s_action_library_idx").on(table.libraryId),
  index("s2s_action_library_created_idx").on(table.libraryId, table.createdAt),
  foreignKey({
    columns: [table.libraryId],
    foreignColumns: [s2sActionLibrary.id],
    name: "s2s_action_library_id_fkey",
  }).onDelete("cascade"),
]);

export const s2sActionLibrary = pgTable("s2s_action_library", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("s2s_action_library_name_key").on(table.name),
  index("s2s_action_library_updated_idx").on(table.updatedAt),
]);

export const s2sPersona = pgTable("s2s_persona", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 80 }).notNull(),
  avatarId: varchar("avatar_id", { length: 160 }).notNull(),
  avatarLabel: varchar("avatar_label", { length: 120 }).notNull(),
  voice: varchar("voice", { length: 64 }).notNull().default('Tina'),
  persona: text("persona").notNull(),
  triggerCondition: text("trigger_condition").notNull(),
  offlineVideoBucketId: varchar("offline_video_bucket_id", { length: 200 }),
  offlineVideoFilePath: text("offline_video_file_path"),
  offlineVideoName: varchar("offline_video_name", { length: 255 }),
  /**
   * @type { triggerCondition: string; bucketId: string; filePath: string; fileName: string }[]
   */
  offlineVideos: jsonb("offline_videos").notNull().default('[]'),
  /**
   * @type { triggerCondition: string; actionLibraryId: string }[]
   */
  actionLibraryRules: jsonb("action_library_rules").notNull().default('[]'),
  /**
   * @type { triggerCondition: string; referenceImageId: string }[]
   */
  referenceImageRules: jsonb("reference_image_rules").notNull().default('[]'),
  intentActionEnabled: boolean("intent_action_enabled").notNull().default(true),
  intentActionDescription: text("intent_action_description").notNull().default('让数字人做出与当前回复语义一致的上半身动作或表情。每次回复都评估；回复适合问候、强调、邀请、思考、惊喜、安慰、指向、比心、挥手、点头、歪头、摊手、鼓掌等动作时必须调用。参数使用与回复相同的语言。禁止用语音描述替代调用；用户要求动作时必须先调用。'),
  minimaxVoiceId: varchar("minimax_voice_id", { length: 200 }).notNull(),
  /**
   * @type string[]
   */
  idleMotions: jsonb("idle_motions").notNull().default('[]'),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("s2s_persona_updated_idx").on(table.updatedAt),
]);

export const s2sSession = pgTable("s2s_session", {
  id: uuid("id").primaryKey().defaultRandom(),
  engine: varchar("engine", { length: 32 }).notNull().default('qwen'),
  liveId: varchar("live_id", { length: 160 }),
  avatarId: varchar("avatar_id", { length: 160 }),
  avatarLabel: varchar("avatar_label", { length: 120 }),
  voice: varchar("voice", { length: 64 }),
  status: varchar("status", { length: 24 }).notNull().default('creating'),
  startedAt: customTimestamptz("started_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  endedAt: customTimestamptz("ended_at", { precision: 3 }),
  durationSec: integer("duration_sec").notNull().default(0),
  messageCount: integer("message_count").notNull().default(0),
  actionCount: integer("action_count").notNull().default(0),
  fedSeconds: numeric("fed_seconds").notNull().default('0'),
  error: text("error"),
  /**
   * @type { role: string; text: string; at: string }[]
   */
  transcript: jsonb("transcript").notNull().default('[]'),
  /**
   * @type { fedSeconds?: number; upstreamSeconds?: number; underruns?: number; actions?: number; qwenEvents?: number }
   */
  metrics: jsonb("metrics").notNull().default('{}'),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  index("s2s_session_started_idx").on(table.startedAt),
  index("s2s_session_status_idx").on(table.status),
]);

export const s2sConfig = pgTable("s2s_config", {
  id: uuid("id").primaryKey().defaultRandom(),
  configScope: varchar("config_scope", { length: 32 }).notNull().unique().default('default'),
  viduApiKey: text("vidu_api_key"),
  viduHost: varchar("vidu_host", { length: 120 }).notNull().default('api.vidu.cn'),
  viduModel: varchar("vidu_model", { length: 64 }),
  avatarId: varchar("avatar_id", { length: 160 }),
  avatarLabel: varchar("avatar_label", { length: 120 }),
  qwenApiKey: text("qwen_api_key"),
  qwenWorkspace: varchar("qwen_workspace", { length: 120 }),
  qwenRegion: varchar("qwen_region", { length: 64 }).notNull().default('ap-southeast-1'),
  qwenModel: varchar("qwen_model", { length: 120 }).notNull().default('qwen3.5-omni-flash-realtime'),
  qwenVoice: varchar("qwen_voice", { length: 64 }).notNull().default('Tina'),
  qwenTemperature: numeric("qwen_temperature").notNull().default('0.4'),
  persona: text("persona"),
  actionEnabled: boolean("action_enabled").notNull().default(true),
  actionMaxPerReply: integer("action_max_per_reply").notNull().default(2),
  idleEnabled: boolean("idle_enabled").notNull().default(true),
  idleIntervalSec: integer("idle_interval_sec").notNull().default(15),
  jitterMs: integer("jitter_ms").notNull().default(400),
  qwenSite: varchar("qwen_site", { length: 24 }).notNull().default('qwencloud'),
  llmApiKey: text("llm_api_key"),
  llmBaseUrl: varchar("llm_base_url", { length: 240 }).notNull().default('https://api.abliteration.ai/v1'),
  llmModel: varchar("llm_model", { length: 120 }).notNull().default('abliterated-model'),
  minimaxApiKey: text("minimax_api_key"),
  minimaxBaseUrl: varchar("minimax_base_url", { length: 240 }).notNull().default('https://api.minimax.cn/v1'),
  minimaxTtsModel: varchar("minimax_tts_model", { length: 120 }).notNull().default('speech-2.8-turbo'),
  idleMotionEnabled: boolean("idle_motion_enabled").notNull().default(true),
  idleMotionInterval: integer("idle_motion_interval").notNull().default(10),
  idleMotionRestAfter: integer("idle_motion_rest_after").notNull().default(5),
  idleMotionSource: varchar("idle_motion_source", { length: 16 }).notNull().default('custom'),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`CASE
    WHEN (current_setting('app.user_id'::text, true) = ''::text) THEN NULL`),
}, (table) => [
  uniqueIndex("s2s_config_scope_key").on(table.configScope),
]);

// table aliases
export const s2sActionTable = s2sAction;
export const s2sActionLibraryTable = s2sActionLibrary;
export const s2sConfigTable = s2sConfig;
export const s2sPersonaTable = s2sPersona;
export const s2sReferenceImageTable = s2sReferenceImage;
export const s2sSessionTable = s2sSession;
