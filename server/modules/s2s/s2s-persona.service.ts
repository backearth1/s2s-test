import {
  BadGatewayException,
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
import { desc, eq } from 'drizzle-orm';

import { s2sPersona } from '@server/database/schema';
import type {
  CreateS2SPersonaRequest,
  DeleteS2SPersonaResponse,
  S2SOfflineVideoConfig,
  S2SPersona,
  S2SPersonaListResponse,
  S2SPersonaOfflineVideo,
  UpdateS2SPersonaRequest,
} from '@shared/api.interface';

export type S2SPersonaRow = typeof s2sPersona.$inferSelect;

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
      persona: row.persona,
      offlineVideos: parseStoredOfflineVideos(row.offlineVideos),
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

  async list(): Promise<S2SPersonaListResponse> {
    const rows = await this.db
      .select()
      .from(s2sPersona)
      .orderBy(desc(s2sPersona.updatedAt));
    return { items: rows.map((row) => this.toView(row)) };
  }

  async create(
    dto: CreateS2SPersonaRequest,
    userId?: string,
  ): Promise<S2SPersona> {
    const rows = await this.db
      .insert(s2sPersona)
      .values({
        name: dto.name.trim(),
        avatarId: dto.avatarId.trim(),
        avatarLabel: dto.avatarLabel.trim(),
        voice: dto.voice.trim(),
        persona: dto.persona.trim(),
        triggerCondition: '',
        offlineVideos: normalizeOfflineVideos(dto.offlineVideos),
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
      patch.voice = dto.voice.trim();
    }
    if (dto.persona !== undefined) {
      patch.persona = dto.persona.trim();
    }
    if (dto.offlineVideos !== undefined) {
      patch.offlineVideos = normalizeOfflineVideos(dto.offlineVideos);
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
