import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { and, count, desc, eq } from 'drizzle-orm';

import { s2sSession } from '@server/database/schema';
import type {
  S2SReconnectAttemptDiagnostic,
  S2SSessionDetail,
  S2SSessionListResponse,
  S2SSessionMetrics,
  S2SSessionSummary,
  S2STranscriptItem,
  S2STranscriptRole,
  UpdateS2SSessionRequest,
} from '@shared/api.interface';
import {
  isS2SReconnectAttemptOutcome,
  isS2SSessionStatus,
} from '@shared/api.interface';

export type S2SSessionRow = typeof s2sSession.$inferSelect;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function readNumber(source: Record<string, unknown>, key: string): number | undefined {
  const value = source[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function readText(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === 'string' ? value.slice(0, 200) : undefined;
}

function readBoolean(
  source: Record<string, unknown>,
  key: string,
): boolean | undefined {
  const value = source[key];
  return typeof value === 'boolean' ? value : undefined;
}

function normalizeReconnectAttemptDetails(
  value: unknown,
): S2SReconnectAttemptDiagnostic[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const details: S2SReconnectAttemptDiagnostic[] = [];
  for (const entry of value.slice(-8)) {
    if (!isRecord(entry)) {
      continue;
    }
    const outcome = readText(entry, 'outcome') ?? '';
    const attempt = readNumber(entry, 'attempt');
    const elapsedMs = readNumber(entry, 'elapsedMs');
    const startedAt = readText(entry, 'startedAt');
    if (
      !isS2SReconnectAttemptOutcome(outcome) ||
      attempt === undefined ||
      elapsedMs === undefined ||
      !startedAt
    ) {
      continue;
    }
    const diagnostic: S2SReconnectAttemptDiagnostic = {
      attempt,
      startedAt,
      elapsedMs,
      outcome,
    };
    const openElapsedMs = readNumber(entry, 'openElapsedMs');
    if (openElapsedMs !== undefined) {
      diagnostic.openElapsedMs = openElapsedMs;
    }
    const closeCode = readNumber(entry, 'closeCode');
    if (closeCode !== undefined) {
      diagnostic.closeCode = closeCode;
    }
    const closeReason = readText(entry, 'closeReason');
    if (closeReason) {
      diagnostic.closeReason = closeReason;
    }
    const wasClean = readBoolean(entry, 'wasClean');
    if (wasClean !== undefined) {
      diagnostic.wasClean = wasClean;
    }
    const readyState = readNumber(entry, 'readyState');
    if (readyState !== undefined) {
      diagnostic.readyState = readyState;
    }
    const ackCode = readText(entry, 'ackCode');
    if (ackCode) {
      diagnostic.ackCode = ackCode;
    }
    const online = readBoolean(entry, 'online');
    if (online !== undefined) {
      diagnostic.online = online;
    }
    const visibility = readText(entry, 'visibility');
    if (visibility) {
      diagnostic.visibility = visibility;
    }
    details.push(diagnostic);
  }
  return details.length > 0 ? details : undefined;
}

function normalizeMetrics(value: unknown): S2SSessionMetrics {
  if (!isRecord(value)) {
    return {};
  }
  const metrics: S2SSessionMetrics = {};
  const numericKeys: (
    | 'fedSeconds'
    | 'upstreamSeconds'
    | 'underruns'
    | 'actions'
    | 'qwenEvents'
    | 'artcVideoWidth'
    | 'artcVideoHeight'
    | 'disconnectCode'
    | 'disconnectConnectedMs'
    | 'disconnectLastMessageAgoMs'
    | 'disconnectLastSendAgoMs'
    | 'reconnectAttempts'
  )[] = [
    'fedSeconds',
    'upstreamSeconds',
    'underruns',
    'actions',
    'qwenEvents',
    'artcVideoWidth',
    'artcVideoHeight',
    'disconnectCode',
    'disconnectConnectedMs',
    'disconnectLastMessageAgoMs',
    'disconnectLastSendAgoMs',
    'reconnectAttempts',
  ];
  for (const key of numericKeys) {
    const parsed = readNumber(value, key);
    if (parsed !== undefined) {
      metrics[key] = parsed;
    }
  }
  const textKeys: ('disconnectedAt' | 'disconnectReason' | 'disconnectVisibility')[] =
    ['disconnectedAt', 'disconnectReason', 'disconnectVisibility'];
  for (const key of textKeys) {
    const parsed = readText(value, key);
    if (parsed !== undefined) {
      metrics[key] = parsed;
    }
  }
  const boolKeys: ('disconnectWasClean' | 'disconnectOnline')[] = [
    'disconnectWasClean',
    'disconnectOnline',
  ];
  for (const key of boolKeys) {
    const parsed = readBoolean(value, key);
    if (parsed !== undefined) {
      metrics[key] = parsed;
    }
  }
  const reconnectResult = readText(value, 'reconnectResult');
  if (reconnectResult === 'recovered' || reconnectResult === 'failed') {
    metrics.reconnectResult = reconnectResult;
  }
  const reconnectAttemptDetails = normalizeReconnectAttemptDetails(
    value.reconnectAttemptDetails,
  );
  if (reconnectAttemptDetails) {
    metrics.reconnectAttemptDetails = reconnectAttemptDetails;
  }
  return metrics;
}

function normalizeTranscript(value: unknown): S2STranscriptItem[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const roles = new Set<S2STranscriptRole>(['user', 'assistant', 'system']);
  const items: S2STranscriptItem[] = [];
  for (const entry of value.slice(-500)) {
    if (!isRecord(entry)) {
      continue;
    }
    const role = typeof entry.role === 'string' ? entry.role : '';
    const text = typeof entry.text === 'string' ? entry.text.slice(0, 4000) : '';
    const at = typeof entry.at === 'string' ? entry.at : '';
    if (!roles.has(role as S2STranscriptRole) || !text) {
      continue;
    }
    items.push({ role: role as S2STranscriptRole, text, at });
  }
  return items;
}

@Injectable()
export class S2sSessionService {
  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  private toSummary(row: S2SSessionRow): S2SSessionSummary {
    const startedAt =
      row.startedAt instanceof Date ? row.startedAt.toISOString() : String(row.startedAt);
    const endedAt =
      row.endedAt instanceof Date ? row.endedAt.toISOString() : row.endedAt ? String(row.endedAt) : null;
    return {
      id: row.id,
      engine: row.engine,
      liveId: row.liveId ?? '',
      avatarLabel: row.avatarLabel ?? row.avatarId ?? '',
      voice: row.voice ?? '',
      status: isS2SSessionStatus(row.status) ? row.status : 'failed',
      startedAt,
      endedAt,
      durationSec: row.durationSec,
      messageCount: row.messageCount,
      actionCount: row.actionCount,
      fedSeconds: Number(row.fedSeconds ?? 0),
      error: row.error ?? '',
    };
  }

  private toDetail(row: S2SSessionRow): S2SSessionDetail {
    return {
      ...this.toSummary(row),
      transcript: normalizeTranscript(row.transcript),
      metrics: normalizeMetrics(row.metrics),
    };
  }

  async create(input: {
    engine: string;
    liveId: string;
    avatarId: string;
    avatarLabel: string;
    voice: string;
    userId?: string;
  }): Promise<string> {
    const rows = await this.db
      .insert(s2sSession)
      .values({
        engine: input.engine,
        liveId: input.liveId,
        avatarId: input.avatarId,
        avatarLabel: input.avatarLabel,
        voice: input.voice,
        status: 'live',
        startedAt: new Date(),
        metrics: {},
        transcript: [],
        ...(input.userId ? { createdBy: input.userId, updatedBy: input.userId } : {}),
      })
      .returning({ id: s2sSession.id });
    return rows[0].id;
  }

  async update(id: string, dto: UpdateS2SSessionRequest): Promise<S2SSessionDetail> {
    const currentRows = await this.db
      .select()
      .from(s2sSession)
      .where(eq(s2sSession.id, id))
      .limit(1);
    const current = currentRows[0];
    if (!current) {
      throw new NotFoundException('会话不存在');
    }

    const patch: Partial<typeof s2sSession.$inferInsert> = { updatedAt: new Date() };
    if (dto.transcript !== undefined) {
      const transcript = normalizeTranscript(dto.transcript);
      patch.transcript = transcript;
      patch.messageCount = transcript.filter((item) => item.role !== 'system').length;
    }
    if (dto.metrics !== undefined) {
      const metrics = normalizeMetrics(dto.metrics);
      patch.metrics = metrics;
      patch.fedSeconds = String(metrics.fedSeconds ?? 0);
    }
    if (dto.actionCount !== undefined) {
      patch.actionCount = dto.actionCount;
    }
    if (dto.durationSec !== undefined) {
      patch.durationSec = dto.durationSec;
    }
    if (dto.error !== undefined) {
      patch.error = dto.error.slice(0, 2000);
    }
    if (dto.status !== undefined) {
      patch.status = dto.status;
      if (dto.status !== 'live') {
        patch.endedAt = new Date();
      }
    }
    if (patch.durationSec === undefined && dto.status && dto.status !== 'live') {
      const startedAt =
        current.startedAt instanceof Date ? current.startedAt : new Date(current.startedAt);
      patch.durationSec = Math.max(
        0,
        Math.round((Date.now() - startedAt.getTime()) / 1000),
      );
    }

    const rows = await this.db
      .update(s2sSession)
      .set(patch)
      .where(eq(s2sSession.id, id))
      .returning();
    if (rows.length === 0) {
      throw new NotFoundException('会话不存在');
    }
    return this.toDetail(rows[0]);
  }

  async list(input: {
    page: number;
    pageSize: number;
    status?: string;
  }): Promise<S2SSessionListResponse> {
    const conditions = input.status
      ? [eq(s2sSession.status, input.status)]
      : [];
    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const items = await this.db
      .select()
      .from(s2sSession)
      .where(whereClause)
      .orderBy(desc(s2sSession.startedAt))
      .limit(input.pageSize)
      .offset((input.page - 1) * input.pageSize);

    const totals = await this.db
      .select({ total: count() })
      .from(s2sSession)
      .where(whereClause);

    return {
      items: items.map((row) => this.toSummary(row)),
      total: totals[0]?.total ?? 0,
      page: input.page,
      pageSize: input.pageSize,
    };
  }

  async detail(id: string): Promise<S2SSessionDetail> {
    const rows = await this.db
      .select()
      .from(s2sSession)
      .where(eq(s2sSession.id, id))
      .limit(1);
    if (!rows[0]) {
      throw new NotFoundException('会话不存在');
    }
    return this.toDetail(rows[0]);
  }

  async ensureExists(id: string): Promise<void> {
    const rows = await this.db
      .select({ id: s2sSession.id })
      .from(s2sSession)
      .where(eq(s2sSession.id, id))
      .limit(1);
    if (!rows[0]) {
      throw new NotFoundException('会话不存在');
    }
  }
}
