import {
  BadGatewayException,
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  FileService,
  PG_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';
import { asc, desc, eq, inArray } from 'drizzle-orm';

import {
  s2sAction,
  s2sActionLibrary,
  s2sPersona,
  s2sReferenceImage,
} from '@server/database/schema';
import {
  S2S_DEFAULT_INTENT_ACTION_DESCRIPTION,
  S2S_REFERENCE_DEFAULT_USER_TEXT,
  isS2SReferenceKind,
  qwenRealtimeVoiceRejection,
  type S2SReferenceKind,
} from '@shared/api.interface';
import type {
  CreateS2SPersonaRequest,
  DeleteS2SPersonaResponse,
  S2SActionLibraryRuleConfig,
  S2SOfflineVideoConfig,
  S2SPersona,
  S2SPersonaActionLibraryRule,
  S2SPersonaListResponse,
  S2SPersonaOfflineVideo,
  S2SPersonaReferenceRule,
  S2SReferenceImageRuleConfig,
  UpdateS2SPersonaRequest,
} from '@shared/api.interface';

export type S2SPersonaRow = typeof s2sPersona.$inferSelect;

function assertRealtimeVoice(voice: string): string {
  const trimmed = voice.trim();
  const error = qwenRealtimeVoiceRejection(trimmed);
  if (error) {
    throw new BadRequestException(error);
  }
  return trimmed;
}

function resolveIntentActionEnabled(enabled: boolean | undefined): boolean {
  if (enabled === false) {
    throw new BadRequestException('每轮对话必须有一个动作输出，动作 FC 不能关闭');
  }
  return true;
}

function resolveIntentActionDescription(description: string | undefined): string {
  return description?.trim() || S2S_DEFAULT_INTENT_ACTION_DESCRIPTION;
}

function normalizeOfflineVideos(
  items: S2SPersonaOfflineVideo[] | undefined,
): S2SPersonaOfflineVideo[] {
  if (!Array.isArray(items)) {
    return [];
  }
  const result: S2SPersonaOfflineVideo[] = [];
  for (const item of items) {
    const triggerCondition = item.triggerCondition.trim();
    const bucketId = item.bucketId.trim();
    const filePath = item.filePath.trim();
    const fileName = item.fileName.trim();
    if (!triggerCondition || !bucketId || !filePath || !fileName) {
      continue;
    }
    result.push({ triggerCondition, bucketId, filePath, fileName });
  }
  return result;
}

function parseStoredOfflineVideos(value: unknown): S2SPersonaOfflineVideo[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: S2SPersonaOfflineVideo[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      continue;
    }
    const record = entry as Record<string, unknown>;
    const triggerCondition =
      typeof record.triggerCondition === 'string'
        ? record.triggerCondition.trim()
        : '';
    const bucketId =
      typeof record.bucketId === 'string' ? record.bucketId.trim() : '';
    const filePath =
      typeof record.filePath === 'string' ? record.filePath.trim() : '';
    const fileName =
      typeof record.fileName === 'string' ? record.fileName.trim() : '';
    if (!triggerCondition || !bucketId || !filePath || !fileName) {
      continue;
    }
    result.push({ triggerCondition, bucketId, filePath, fileName });
  }
  return result;
}

function normalizeIdleMotions(items: string[] | undefined): string[] {
  if (!Array.isArray(items)) {
    return [];
  }
  return items
    .map((item) => item.trim())
    .filter((item) => item.length > 0 && item.length <= 200)
    .slice(0, 50);
}

function parseStoredIdleMotions(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return normalizeIdleMotions(
    value.filter((item): item is string => typeof item === 'string'),
  );
}

function normalizeActionLibraryRules(
  items: S2SPersonaActionLibraryRule[] | undefined,
): S2SPersonaActionLibraryRule[] {
  if (!Array.isArray(items)) {
    return [];
  }
  const result: S2SPersonaActionLibraryRule[] = [];
  for (const item of items) {
    const triggerCondition = item.triggerCondition.trim();
    const actionLibraryId = item.actionLibraryId.trim();
    if (!triggerCondition || !actionLibraryId) {
      continue;
    }
    result.push({ triggerCondition, actionLibraryId });
  }
  return result;
}

function parseStoredActionLibraryRules(
  value: unknown,
): S2SPersonaActionLibraryRule[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: S2SPersonaActionLibraryRule[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      continue;
    }
    const record = entry as Record<string, unknown>;
    const triggerCondition =
      typeof record.triggerCondition === 'string'
        ? record.triggerCondition.trim()
        : '';
    const actionLibraryId =
      typeof record.actionLibraryId === 'string'
        ? record.actionLibraryId.trim()
        : '';
    if (!triggerCondition || !actionLibraryId) {
      continue;
    }
    result.push({ triggerCondition, actionLibraryId });
  }
  return result;
}

function normalizeReferenceImageRules(
  items: S2SPersonaReferenceRule[] | undefined,
): S2SPersonaReferenceRule[] {
  if (!Array.isArray(items)) {
    return [];
  }
  const result: S2SPersonaReferenceRule[] = [];
  for (const item of items) {
    const triggerCondition = item.triggerCondition.trim();
    const kind = isS2SReferenceKind(item.kind) ? item.kind : null;
    if (!triggerCondition || !kind) {
      continue;
    }
    const referenceImageIds = Array.from(
      new Set(
        (Array.isArray(item.referenceImageIds)
          ? item.referenceImageIds
          : []
        )
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    );
    if (referenceImageIds.length === 0) {
      continue;
    }
    if (kind === 'object' && referenceImageIds.length > 1) {
      throw new BadRequestException('手持物品参考图只能选择一张');
    }
    result.push({ triggerCondition, kind, referenceImageIds });
  }
  return result;
}

interface StoredReferenceImageRule {
  triggerCondition: string;
  kind: S2SReferenceKind | null;
  referenceImageIds: string[];
}

function parseStoredReferenceImageRules(
  value: unknown,
): StoredReferenceImageRule[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: StoredReferenceImageRule[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      continue;
    }
    const record = entry as Record<string, unknown>;
    const triggerCondition =
      typeof record.triggerCondition === 'string'
        ? record.triggerCondition.trim()
        : '';
    const rawIds = Array.isArray(record.referenceImageIds)
      ? record.referenceImageIds
      : typeof record.referenceImageId === 'string'
        ? [record.referenceImageId]
        : [];
    const referenceImageIds = Array.from(
      new Set(
        rawIds
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    );
    if (!triggerCondition || referenceImageIds.length === 0) {
      continue;
    }
    const kind =
      typeof record.kind === 'string' && isS2SReferenceKind(record.kind)
        ? record.kind
        : null;
    result.push({
      triggerCondition,
      kind,
      referenceImageIds:
        kind === 'object' ? referenceImageIds.slice(0, 1) : referenceImageIds,
    });
  }
  return result;
}

@Injectable()
export class S2sPersonaService {
  private readonly logger = new Logger(S2sPersonaService.name);

  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly fileService: FileService,
  ) {}

  private toView(row: S2SPersonaRow): S2SPersona {
    return {
      id: row.id,
      name: row.name,
      avatarId: row.avatarId,
      avatarLabel: row.avatarLabel,
      voice: row.voice,
      minimaxVoiceId: row.minimaxVoiceId ?? '',
      idleMotions: parseStoredIdleMotions(row.idleMotions),
      persona: row.persona,
      intentActionEnabled: true,
      intentActionDescription:
        (row.intentActionDescription ?? '').trim() ||
        S2S_DEFAULT_INTENT_ACTION_DESCRIPTION,
      offlineVideos: parseStoredOfflineVideos(row.offlineVideos),
      actionLibraryRules: parseStoredActionLibraryRules(row.actionLibraryRules),
      referenceImageRules: parseStoredReferenceImageRules(
        row.referenceImageRules,
      ).map((rule) => ({
        triggerCondition: rule.triggerCondition,
        kind: rule.kind ?? 'object',
        referenceImageIds: rule.referenceImageIds,
      })),
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : '',
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : '',
    };
  }

  async findRow(id: string): Promise<S2SPersonaRow | null> {
    const rows = await this.db
      .select()
      .from(s2sPersona)
      .where(eq(s2sPersona.id, id))
      .limit(1);
    return rows[0] ?? null;
  }

  resolveIdleMotions(row: S2SPersonaRow): string[] {
    return parseStoredIdleMotions(row.idleMotions);
  }

  async resolveOfflineVideos(
    row: S2SPersonaRow,
  ): Promise<S2SOfflineVideoConfig[]> {
    const items = parseStoredOfflineVideos(row.offlineVideos);
    if (items.length === 0) {
      return [];
    }
    try {
      return await Promise.all(
        items.map(async (item) => {
          const videoUrl = await this.fileService
            .from(item.bucketId)
            .createSignedUrl(item.filePath, 21600);
          if (!/^https?:\/\//iu.test(videoUrl)) {
            throw new Error('签名 URL 不是 HTTP(S) 地址');
          }
          return { triggerCondition: item.triggerCondition, videoUrl };
        }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error('离线视频签名失败', message);
      throw new BadGatewayException('离线视频读取失败，请在人设库重新上传视频');
    }
  }

  async resolveActionLibraryRules(
    row: S2SPersonaRow,
  ): Promise<S2SActionLibraryRuleConfig[]> {
    const rules = parseStoredActionLibraryRules(row.actionLibraryRules);
    if (rules.length === 0) {
      return [];
    }
    const libraryIds = Array.from(
      new Set(rules.map((rule) => rule.actionLibraryId)),
    );
    const [libraries, actions] = await Promise.all([
      this.db
        .select({ id: s2sActionLibrary.id, name: s2sActionLibrary.name })
        .from(s2sActionLibrary)
        .where(inArray(s2sActionLibrary.id, libraryIds)),
      this.db
        .select({ libraryId: s2sAction.libraryId, content: s2sAction.content })
        .from(s2sAction)
        .where(inArray(s2sAction.libraryId, libraryIds))
        .orderBy(asc(s2sAction.createdAt), asc(s2sAction.id)),
    ]);
    const libraryMap = new Map(
      libraries.map((library) => [library.id, library.name]),
    );
    const actionMap = new Map<string, string[]>();
    for (const action of actions) {
      const content = action.content.trim();
      if (!content) {
        continue;
      }
      const list = actionMap.get(action.libraryId) ?? [];
      list.push(content);
      actionMap.set(action.libraryId, list);
    }
    const result: S2SActionLibraryRuleConfig[] = [];
    for (const rule of rules) {
      const libraryName = libraryMap.get(rule.actionLibraryId);
      if (!libraryName) {
        this.logger.warn(`动作库规则引用的动作库不存在：${rule.actionLibraryId}`);
        continue;
      }
      const contents = actionMap.get(rule.actionLibraryId) ?? [];
      if (contents.length === 0) {
        this.logger.warn(`动作库暂无可执行动作：${libraryName}`);
        continue;
      }
      result.push({
        triggerCondition: rule.triggerCondition,
        libraryId: rule.actionLibraryId,
        libraryName,
        actions: contents,
      });
    }
    return result;
  }

  async resolveReferenceImageRules(
    row: S2SPersonaRow,
  ): Promise<S2SReferenceImageRuleConfig[]> {
    const rules = parseStoredReferenceImageRules(row.referenceImageRules);
    if (rules.length === 0) {
      return [];
    }
    const imageIds = Array.from(
      new Set(rules.flatMap((rule) => rule.referenceImageIds)),
    );
    const images = await this.db
      .select({
        id: s2sReferenceImage.id,
        kind: s2sReferenceImage.kind,
        fileName: s2sReferenceImage.fileName,
        sizeBytes: s2sReferenceImage.sizeBytes,
        userText: s2sReferenceImage.userText,
      })
      .from(s2sReferenceImage)
      .where(inArray(s2sReferenceImage.id, imageIds));
    const imageMap = new Map(images.map((image) => [image.id, image]));
    const result: S2SReferenceImageRuleConfig[] = [];
    for (const rule of rules) {
      const candidates: Array<{
        imageId: string;
        fileName: string;
        sizeBytes: number;
        kind: S2SReferenceKind;
        userText: string;
      }> = [];
      for (const imageId of rule.referenceImageIds) {
        const image = imageMap.get(imageId);
        if (!image) {
          this.logger.warn(`参考图规则引用的参考图不存在：${imageId}`);
          continue;
        }
        if (!isS2SReferenceKind(image.kind)) {
          this.logger.warn(`参考图分类无效，已跳过：${imageId}`);
          continue;
        }
        if (rule.kind && image.kind !== rule.kind) {
          this.logger.warn(
            `参考图规则分类与图片分类不一致，已跳过：${imageId}`,
          );
          continue;
        }
        candidates.push({
          imageId: image.id,
          fileName: image.fileName,
          sizeBytes: image.sizeBytes,
          kind: image.kind,
          userText: image.userText,
        });
      }
      if (candidates.length === 0) {
        this.logger.warn(
          `参考图规则没有可用参考图：${rule.triggerCondition}`,
        );
        continue;
      }
      const effectiveKind = rule.kind ?? candidates[0].kind;
      const matching = candidates.filter(
        (item) => item.kind === effectiveKind,
      );
      for (const item of candidates) {
        if (item.kind !== effectiveKind) {
          this.logger.warn(
            `参考图规则混合了不同分类的图片，已跳过：${item.imageId}`,
          );
        }
      }
      const imagesForRule = (
        effectiveKind === 'object' ? matching.slice(0, 1) : matching
      ).map((item) => ({
        imageId: item.imageId,
        fileName: item.fileName,
        sizeBytes: item.sizeBytes,
        userText:
          item.userText.trim() ||
          S2S_REFERENCE_DEFAULT_USER_TEXT[effectiveKind],
      }));
      result.push({
        triggerCondition: rule.triggerCondition,
        kind: effectiveKind,
        images: imagesForRule,
      });
    }
    return result;
  }

  private async withOfflineVideoUrls(
    persona: S2SPersona,
  ): Promise<S2SPersona> {
    if (persona.offlineVideos.length === 0) {
      return persona;
    }
    const offlineVideos = await Promise.all(
      persona.offlineVideos.map(async (item) => {
        try {
          const videoUrl = await this.fileService
            .from(item.bucketId)
            .createSignedUrl(item.filePath, 3600);
          return /^https?:\/\//iu.test(videoUrl)
            ? { ...item, videoUrl }
            : item;
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          this.logger.warn(
            `离线视频预览地址签名失败：${item.fileName} ${message}`,
          );
          return item;
        }
      }),
    );
    return { ...persona, offlineVideos };
  }

  async list(): Promise<S2SPersonaListResponse> {
    const rows = await this.db
      .select()
      .from(s2sPersona)
      .orderBy(desc(s2sPersona.updatedAt));
    const items = await Promise.all(
      rows.map((row) => this.withOfflineVideoUrls(this.toView(row))),
    );
    return { items };
  }

  async create(
    dto: CreateS2SPersonaRequest,
    userId?: string,
  ): Promise<S2SPersona> {
    const intentActionEnabled = resolveIntentActionEnabled(
      dto.intentActionEnabled,
    );
    const intentActionDescription = resolveIntentActionDescription(
      dto.intentActionDescription,
    );
    const rows = await this.db
      .insert(s2sPersona)
      .values({
        name: dto.name.trim(),
        avatarId: dto.avatarId.trim(),
        avatarLabel: dto.avatarLabel.trim(),
        voice: assertRealtimeVoice(dto.voice),
        minimaxVoiceId: (dto.minimaxVoiceId ?? '').trim(),
        idleMotions: normalizeIdleMotions(dto.idleMotions),
        persona: dto.persona.trim(),
        triggerCondition: '',
        intentActionEnabled,
        intentActionDescription,
        offlineVideos: normalizeOfflineVideos(dto.offlineVideos),
        actionLibraryRules: normalizeActionLibraryRules(dto.actionLibraryRules),
        referenceImageRules: normalizeReferenceImageRules(
          dto.referenceImageRules,
        ),
        ...(userId ? { createdBy: userId, updatedBy: userId } : {}),
      })
      .returning();
    return this.toView(rows[0]);
  }

  async update(
    id: string,
    dto: UpdateS2SPersonaRequest,
    userId?: string,
  ): Promise<S2SPersona> {
    const patch: Partial<typeof s2sPersona.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (dto.name !== undefined) {
      patch.name = dto.name.trim();
    }
    if (dto.avatarId !== undefined) {
      patch.avatarId = dto.avatarId.trim();
    }
    if (dto.avatarLabel !== undefined) {
      patch.avatarLabel = dto.avatarLabel.trim();
    }
    if (dto.voice !== undefined) {
      patch.voice = assertRealtimeVoice(dto.voice);
    }
    if (dto.minimaxVoiceId !== undefined) {
      patch.minimaxVoiceId = dto.minimaxVoiceId.trim();
    }
    if (dto.idleMotions !== undefined) {
      patch.idleMotions = normalizeIdleMotions(dto.idleMotions);
    }
    if (dto.persona !== undefined) {
      patch.persona = dto.persona.trim();
    }
    if (dto.intentActionEnabled !== undefined) {
      patch.intentActionEnabled = resolveIntentActionEnabled(
        dto.intentActionEnabled,
      );
    }
    if (dto.intentActionDescription !== undefined) {
      patch.intentActionDescription = resolveIntentActionDescription(
        dto.intentActionDescription,
      );
    }
    if (dto.offlineVideos !== undefined) {
      patch.offlineVideos = normalizeOfflineVideos(dto.offlineVideos);
    }
    if (dto.actionLibraryRules !== undefined) {
      patch.actionLibraryRules = normalizeActionLibraryRules(
        dto.actionLibraryRules,
      );
    }
    if (dto.referenceImageRules !== undefined) {
      patch.referenceImageRules = normalizeReferenceImageRules(
        dto.referenceImageRules,
      );
    }
    if (userId) {
      patch.updatedBy = userId;
    }

    const rows = await this.db
      .update(s2sPersona)
      .set(patch)
      .where(eq(s2sPersona.id, id))
      .returning();
    if (rows.length === 0) {
      throw new NotFoundException('人设不存在或已被删除');
    }
    return this.toView(rows[0]);
  }

  async remove(id: string): Promise<DeleteS2SPersonaResponse> {
    const rows = await this.db
      .delete(s2sPersona)
      .where(eq(s2sPersona.id, id))
      .returning({ id: s2sPersona.id });
    if (rows.length === 0) {
      throw new NotFoundException('人设不存在或已被删除');
    }
    return { id: rows[0].id };
  }
}
