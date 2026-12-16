import { Inject, Injectable, Logger } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { eq } from 'drizzle-orm';

import { s2sConfig } from '@server/database/schema';
import type { S2SConfigView, UpdateS2SConfigRequest } from '@shared/api.interface';

const CONFIG_SCOPE = 'default';

export type S2SConfigRow = typeof s2sConfig.$inferSelect;

function extractPostgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const record = current as Record<string, unknown>;
    if (typeof record.code === 'string') {
      return record.code;
    }
    current = record.cause;
  }
  return undefined;
}

export function normalizeHost(value: string): string {
  const host = value
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .trim();
  return host || 'api.vidu.cn';
}

@Injectable()
export class S2sConfigService {
  private readonly logger = new Logger(S2sConfigService.name);

  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  private async findRow(): Promise<S2SConfigRow | null> {
    const rows = await this.db
      .select()
      .from(s2sConfig)
      .where(eq(s2sConfig.configScope, CONFIG_SCOPE))
      .limit(1);
    return rows[0] ?? null;
  }

  async getRow(): Promise<S2SConfigRow> {
    const existing = await this.findRow();
    if (existing) {
      return existing;
    }
    try {
      const inserted = await this.db
        .insert(s2sConfig)
        .values({ configScope: CONFIG_SCOPE })
        .returning();
      return inserted[0];
    } catch (error) {
      if (extractPostgresErrorCode(error) === '23505') {
        const raced = await this.findRow();
        if (raced) {
          return raced;
        }
      }
      this.logger.error('读取 S2S 配置失败', String(error));
      throw error;
    }
  }

  toView(row: S2SConfigRow): S2SConfigView {
    return {
      viduApiKeySet: Boolean(row.viduApiKey),
      qwenSite: row.qwenSite,
      viduHost: row.viduHost,
      viduModel: row.viduModel,
      avatarId: row.avatarId ?? '',
      avatarLabel: row.avatarLabel ?? '',
      qwenApiKeySet: Boolean(row.qwenApiKey),
      qwenWorkspace: row.qwenWorkspace ?? '',
      qwenRegion: row.qwenRegion,
      qwenModel: row.qwenModel,
      qwenVoice: row.qwenVoice,
      qwenTemperature: Number(row.qwenTemperature ?? 0.4),
      persona: row.persona ?? '',
      actionEnabled: row.actionEnabled,
      actionMaxPerReply: row.actionMaxPerReply,
      idleEnabled: row.idleEnabled,
      idleIntervalSec: row.idleIntervalSec,
      jitterMs: row.jitterMs,
      ready: {
        vidu: Boolean(row.viduApiKey),
        qwen: Boolean(
          row.qwenApiKey && (row.qwenSite === 'qwencloud' || row.qwenWorkspace),
        ),
        avatar: Boolean(row.avatarId),
      },
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : '',
    };
  }

  async update(dto: UpdateS2SConfigRequest, userId?: string): Promise<S2SConfigView> {
    const current = await this.getRow();
    const patch: Partial<typeof s2sConfig.$inferInsert> = {};

    if (dto.viduApiKey !== undefined && dto.viduApiKey.trim() !== '') {
      patch.viduApiKey = dto.viduApiKey.trim();
    }
    if (dto.clearViduApiKey) {
      patch.viduApiKey = null;
    }
    if (dto.viduHost !== undefined && dto.viduHost.trim() !== '') {
      patch.viduHost = normalizeHost(dto.viduHost);
    }
    if (dto.viduModel !== undefined && dto.viduModel.trim() !== '') {
      patch.viduModel = dto.viduModel.trim();
    }
    if (dto.avatarId !== undefined) {
      patch.avatarId = dto.avatarId.trim() || null;
    }
    if (dto.avatarLabel !== undefined) {
      patch.avatarLabel = dto.avatarLabel.trim() || null;
    }
    if (dto.qwenApiKey !== undefined && dto.qwenApiKey.trim() !== '') {
      patch.qwenApiKey = dto.qwenApiKey.trim();
    }
    if (dto.clearQwenApiKey) {
      patch.qwenApiKey = null;
    }
    if (dto.qwenSite !== undefined) {
      patch.qwenSite = dto.qwenSite;
    }
    if (dto.qwenWorkspace !== undefined) {
      patch.qwenWorkspace = dto.qwenWorkspace.trim() || null;
    }
    if (dto.qwenRegion !== undefined) {
      patch.qwenRegion = dto.qwenRegion;
    }
    if (dto.qwenModel !== undefined && dto.qwenModel.trim() !== '') {
      patch.qwenModel = dto.qwenModel.trim();
    }
    if (dto.qwenVoice !== undefined && dto.qwenVoice.trim() !== '') {
      patch.qwenVoice = dto.qwenVoice.trim();
    }
    if (dto.qwenTemperature !== undefined) {
      patch.qwenTemperature = dto.qwenTemperature.toFixed(2);
    }
    if (dto.persona !== undefined) {
      patch.persona = dto.persona.trim() || null;
    }
    if (dto.actionEnabled !== undefined) {
      patch.actionEnabled = dto.actionEnabled;
    }
    if (dto.actionMaxPerReply !== undefined) {
      patch.actionMaxPerReply = dto.actionMaxPerReply;
    }
    if (dto.idleEnabled !== undefined) {
      patch.idleEnabled = dto.idleEnabled;
    }
    if (dto.idleIntervalSec !== undefined) {
      patch.idleIntervalSec = dto.idleIntervalSec;
    }
    if (dto.jitterMs !== undefined) {
      patch.jitterMs = dto.jitterMs;
    }

    if (Object.keys(patch).length === 0) {
      return this.toView(current);
    }

    patch.updatedAt = new Date();
    if (userId) {
      patch.updatedBy = userId;
    }

    const rows = await this.db
      .update(s2sConfig)
      .set(patch)
      .where(eq(s2sConfig.id, current.id))
      .returning();

    if (rows.length === 0) {
      throw new Error('配置更新未生效');
    }
    return this.toView(rows[0]);
  }
}
