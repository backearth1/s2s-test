import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import {
  QWEN_REGIONS,
  QWEN_SITES,
  S2S_AVAILABLE_ENGINES,
  S2S_IDLE_MOTION_INTERVAL_MAX,
  S2S_IDLE_MOTION_INTERVAL_MIN,
  S2S_IDLE_MOTION_REST_MAX,
  S2S_IDLE_MOTION_REST_MIN,
  S2S_IDLE_MOTION_SOURCES,
  S2S_LLM_TOOL_CHOICES,
  S2S_REFERENCE_KINDS,
  S2S_SESSION_STATUSES,
  S2S_TEST_TARGETS,
  S2S_TRANSCRIPT_ROLES,
  S2S_VIDU_MODELS,
} from '@shared/api.interface';
import type {
  CloneS2SVoiceRequest,
  CreateS2SPersonaRequest,
  CreateS2SSessionRequest,
  QwenRealtimeConfig,
  QwenSdpRequest,
  QwenToolDefinition,
  S2SLlmChatRequest,
  S2SLlmMessage,
  S2SPersonaActionLibraryRule,
  S2SPersonaOfflineVideo,
  S2SPersonaReferenceRule,
  S2STestRequest,
  S2STranscriptItem,
  S2STtsSynthesizeRequest,
  UpdateS2SConfigRequest,
  UpdateS2SPersonaRequest,
  UpdateS2SSessionRequest,
} from '@shared/api.interface';

const trimOptionalString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimStringArray = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

const emptyStringToUndefined = ({
  obj,
  key,
  value,
}: {
  obj: Record<string, unknown>;
  key: string;
  value: unknown;
}): unknown => (obj[key] === '' ? undefined : value);

export class UpdateS2SConfigDto implements UpdateS2SConfigRequest {
  @IsOptional()
  @IsString()
  @MaxLength(400)
  viduApiKey?: string;

  @IsOptional()
  @IsBoolean()
  clearViduApiKey?: boolean;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  viduHost?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(160)
  avatarId?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  avatarLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  qwenApiKey?: string;

  @IsOptional()
  @IsBoolean()
  clearQwenApiKey?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  llmApiKey?: string;

  @IsOptional()
  @IsBoolean()
  clearLlmApiKey?: boolean;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(240)
  @Matches(/^https?:\/\//i, { message: '请输入 http(s) 地址' })
  llmBaseUrl?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  llmModel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  minimaxApiKey?: string;

  @IsOptional()
  @IsBoolean()
  clearMinimaxApiKey?: boolean;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(240)
  @Matches(/^https?:\/\//i, { message: '请输入 http(s) 地址' })
  minimaxBaseUrl?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  minimaxTtsModel?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @IsIn(QWEN_SITES)
  qwenSite?: 'qwencloud' | 'aliyun';

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  qwenWorkspace?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @IsIn(QWEN_REGIONS)
  qwenRegion?: 'cn-beijing' | 'ap-southeast-1';

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  qwenModel?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(64)
  qwenVoice?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(1.5)
  qwenTemperature?: number;

  @IsOptional()
  @IsString()
  @MaxLength(12000)
  persona?: string;

  @IsOptional()
  @IsBoolean()
  actionEnabled?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1)
  actionMaxPerReply?: number;

  @IsOptional()
  @IsBoolean()
  idleMotionEnabled?: boolean;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @IsIn(S2S_IDLE_MOTION_SOURCES)
  idleMotionSource?: 'default' | 'custom' | 'mixed';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(S2S_IDLE_MOTION_INTERVAL_MIN)
  @Max(S2S_IDLE_MOTION_INTERVAL_MAX)
  idleMotionInterval?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(S2S_IDLE_MOTION_REST_MIN)
  @Max(S2S_IDLE_MOTION_REST_MAX)
  idleMotionRestAfter?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1500)
  jitterMs?: number;
}

export class S2SPersonaOfflineVideoDto implements S2SPersonaOfflineVideo {
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  triggerCondition!: string;

  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  bucketId!: string;

  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  filePath!: string;

  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName!: string;
}

export class S2SPersonaActionLibraryRuleDto
  implements S2SPersonaActionLibraryRule
{
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  triggerCondition!: string;

  @Transform(trimOptionalString)
  @IsUUID()
  actionLibraryId!: string;
}

export class S2SPersonaReferenceRuleDto implements S2SPersonaReferenceRule {
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  triggerCondition!: string;

  @Transform(trimOptionalString)
  @IsString()
  @IsIn(S2S_REFERENCE_KINDS)
  kind!: 'garment' | 'object' | 'background';

  @Transform(trimStringArray)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @IsUUID(undefined, { each: true })
  referenceImageIds!: string[];
}

export class CreateS2SPersonaDto implements CreateS2SPersonaRequest {
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  avatarId!: string;

  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  avatarLabel!: string;

  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  voice!: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(200)
  minimaxVoiceId?: string;

  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  idleMotions?: string[];

  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(12000)
  persona!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => S2SPersonaOfflineVideoDto)
  offlineVideos?: S2SPersonaOfflineVideoDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => S2SPersonaActionLibraryRuleDto)
  actionLibraryRules?: S2SPersonaActionLibraryRuleDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => S2SPersonaReferenceRuleDto)
  referenceImageRules?: S2SPersonaReferenceRuleDto[];

  @IsOptional()
  @IsBoolean()
  intentActionEnabled?: boolean;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(2000)
  intentActionDescription?: string;
}

export class UpdateS2SPersonaDto implements UpdateS2SPersonaRequest {
  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  avatarId?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(120)
  avatarLabel?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  voice?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(200)
  minimaxVoiceId?: string;

  @IsOptional()
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  idleMotions?: string[];

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(12000)
  persona?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => S2SPersonaOfflineVideoDto)
  offlineVideos?: S2SPersonaOfflineVideoDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => S2SPersonaActionLibraryRuleDto)
  actionLibraryRules?: S2SPersonaActionLibraryRuleDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => S2SPersonaReferenceRuleDto)
  referenceImageRules?: S2SPersonaReferenceRuleDto[];

  @IsOptional()
  @IsBoolean()
  intentActionEnabled?: boolean;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(2000)
  intentActionDescription?: string;
}

export class S2STestDto implements S2STestRequest {
  @IsIn(S2S_TEST_TARGETS)
  target!: 'vidu' | 'qwen' | 'llm' | 'tts';
}

export class CreateS2SSessionDto implements CreateS2SSessionRequest {
  @Transform(trimOptionalString)
  @IsIn(S2S_AVAILABLE_ENGINES)
  engine!: 'qwen' | 'llm-tts';

  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  personaId!: string;

  @Transform(trimOptionalString)
  @IsString()
  @IsIn(S2S_VIDU_MODELS)
  viduModel!: 'vidu-s2' | 'vidu-s3';
}

export class S2SLlmChatDto implements S2SLlmChatRequest {
  @IsArray()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @Type(() => Object)
  messages!: S2SLlmMessage[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsObject({ each: true })
  @Type(() => Object)
  tools?: QwenToolDefinition[];

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(2)
  temperature?: number;

  @IsOptional()
  @IsIn(S2S_LLM_TOOL_CHOICES)
  toolChoice?: 'auto' | 'required';
}

export class S2STtsSynthesizeDto implements S2STtsSynthesizeRequest {
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  text!: string;

  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  voiceId!: string;
}

export class QwenSdpDto implements QwenSdpRequest {
  @IsString()
  @MaxLength(200000)
  sdp!: string;
}

export class CloneS2SVoiceDto implements CloneS2SVoiceRequest {
  @Transform(trimOptionalString)
  @IsString()
  @MinLength(1)
  @MaxLength(12)
  @Matches(/^[A-Za-z0-9_]+$/u)
  preferredName!: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(2000)
  audioUrl?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(200)
  bucketId?: string;

  @IsOptional()
  @Transform(trimOptionalString)
  @IsString()
  @MaxLength(1000)
  filePath?: string;
}

export class TranscriptItemDto implements S2STranscriptItem {
  @IsIn(S2S_TRANSCRIPT_ROLES)
  role!: 'user' | 'assistant' | 'system';

  @IsString()
  @MaxLength(4000)
  text!: string;

  @IsString()
  @MaxLength(40)
  at!: string;
}

export class UpdateS2SSessionDto implements UpdateS2SSessionRequest {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => TranscriptItemDto)
  transcript?: TranscriptItemDto[];

  @IsOptional()
  @IsObject()
  metrics?: Record<string, unknown>;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  actionCount?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(86400)
  durationSec?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  error?: string;

  @IsOptional()
  @IsIn(['live', 'ended', 'failed'])
  status?: 'live' | 'ended' | 'failed';
}

export class ListSessionsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;

  @IsOptional()
  @Transform(emptyStringToUndefined)
  @IsIn(S2S_SESSION_STATUSES)
  status?: 'creating' | 'live' | 'ended' | 'failed';
}
