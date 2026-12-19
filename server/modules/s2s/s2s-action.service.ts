import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PG_DATABASE,
  type PostgresJsDatabase,
} from '@lark-apaas/fullstack-nestjs-core';
import { and, asc, count, desc, eq } from 'drizzle-orm';

import { s2sAction, s2sActionLibrary } from '@server/database/schema';
import {
  isS2SActionEvaluation,
  type CreateS2SActionLibraryRequest,
  type CreateS2SActionRequest,
  type DeleteS2SActionLibraryResponse,
  type DeleteS2SActionResponse,
  type ImportS2SActionsRequest,
  type ImportS2SActionsResponse,
  type S2SAction,
  type S2SActionEvaluation,
  type S2SActionLibrary,
  type S2SActionLibraryListResponse,
  type S2SActionListResponse,
  type UpdateS2SActionEvaluationRequest,
  type UpdateS2SActionLibraryRequest,
  type UpdateS2SActionRequest,
} from '@shared/api.interface';

type S2SActionLibraryRow = typeof s2sActionLibrary.$inferSelect;
type S2SActionRow = typeof s2sAction.$inferSelect;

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

@Injectable()
export class S2sActionService {
  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  private toLibraryView(
    row: S2SActionLibraryRow,
    actionCount: number,
  ): S2SActionLibrary {
    return {
      id: row.id,
      name: row.name,
      actionCount,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : '',
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : '',
    };
  }

  private toActionView(row: S2SActionRow): S2SAction {
    const evaluation: S2SActionEvaluation | null =
      row.evaluation && isS2SActionEvaluation(row.evaluation)
        ? row.evaluation
        : null;
    return {
      id: row.id,
      libraryId: row.libraryId,
      content: row.content,
      evaluation,
      evaluatedAt:
        row.evaluatedAt instanceof Date ? row.evaluatedAt.toISOString() : null,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : '',
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : '',
    };
  }

  private async ensureLibrary(id: string): Promise<void> {
    const rows = await this.db
      .select({ id: s2sActionLibrary.id })
      .from(s2sActionLibrary)
      .where(eq(s2sActionLibrary.id, id))
      .limit(1);
    if (rows.length === 0) {
      throw new NotFoundException('动作库不存在或已被删除');
    }
  }

  async listLibraries(): Promise<S2SActionLibraryListResponse> {
    const rows = await this.db
      .select()
      .from(s2sActionLibrary)
      .orderBy(desc(s2sActionLibrary.updatedAt));
    const counts = await this.db
      .select({ libraryId: s2sAction.libraryId, total: count() })
      .from(s2sAction)
      .groupBy(s2sAction.libraryId);
    const countMap = new Map(
      counts.map((item) => [item.libraryId, Number(item.total)]),
    );
    return {
      items: rows.map((row) =>
        this.toLibraryView(row, countMap.get(row.id) ?? 0),
      ),
    };
  }

  async createLibrary(
    dto: CreateS2SActionLibraryRequest,
    userId?: string,
  ): Promise<S2SActionLibrary> {
    const name = dto.name.trim();
    try {
      const rows = await this.db
        .insert(s2sActionLibrary)
        .values({
          name,
          ...(userId ? { createdBy: userId, updatedBy: userId } : {}),
        })
        .returning();
      return this.toLibraryView(rows[0], 0);
    } catch (error) {
      if (extractPostgresErrorCode(error) === '23505') {
        throw new ConflictException('动作库名称已存在');
      }
      throw error;
    }
  }

  async updateLibrary(
    id: string,
    dto: UpdateS2SActionLibraryRequest,
    userId?: string,
  ): Promise<S2SActionLibrary> {
    const name = dto.name.trim();
    try {
      const rows = await this.db
        .update(s2sActionLibrary)
        .set({
          name,
          updatedAt: new Date(),
          ...(userId ? { updatedBy: userId } : {}),
        })
        .where(eq(s2sActionLibrary.id, id))
        .returning();
      if (rows.length === 0) {
        throw new NotFoundException('动作库不存在或已被删除');
      }
      const counts = await this.db
        .select({ total: count() })
        .from(s2sAction)
        .where(eq(s2sAction.libraryId, id));
      return this.toLibraryView(rows[0], Number(counts[0]?.total ?? 0));
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      if (extractPostgresErrorCode(error) === '23505') {
        throw new ConflictException('动作库名称已存在');
      }
      throw error;
    }
  }

  async removeLibrary(id: string): Promise<DeleteS2SActionLibraryResponse> {
    const rows = await this.db
      .delete(s2sActionLibrary)
      .where(eq(s2sActionLibrary.id, id))
      .returning({ id: s2sActionLibrary.id });
    if (rows.length === 0) {
      throw new NotFoundException('动作库不存在或已被删除');
    }
    return { id: rows[0].id };
  }

  async listActions(libraryId: string): Promise<S2SActionListResponse> {
    await this.ensureLibrary(libraryId);
    const rows = await this.db
      .select()
      .from(s2sAction)
      .where(eq(s2sAction.libraryId, libraryId))
      .orderBy(asc(s2sAction.createdAt), asc(s2sAction.id));
    return { items: rows.map((row) => this.toActionView(row)) };
  }

  async createAction(
    libraryId: string,
    dto: CreateS2SActionRequest,
    userId?: string,
  ): Promise<S2SAction> {
    await this.ensureLibrary(libraryId);
    const rows = await this.db
      .insert(s2sAction)
      .values({
        libraryId,
        content: dto.content.trim(),
        ...(userId ? { createdBy: userId, updatedBy: userId } : {}),
      })
      .returning();
    return this.toActionView(rows[0]);
  }

  async updateAction(
    libraryId: string,
    actionId: string,
    dto: UpdateS2SActionRequest,
    userId?: string,
  ): Promise<S2SAction> {
    await this.ensureLibrary(libraryId);
    const rows = await this.db
      .update(s2sAction)
      .set({
        content: dto.content.trim(),
        updatedAt: new Date(),
        ...(userId ? { updatedBy: userId } : {}),
      })
      .where(
        and(eq(s2sAction.id, actionId), eq(s2sAction.libraryId, libraryId)),
      )
      .returning();
    if (rows.length === 0) {
      throw new NotFoundException('动作不存在或已被删除');
    }
    return this.toActionView(rows[0]);
  }

  async updateActionEvaluation(
    libraryId: string,
    actionId: string,
    dto: UpdateS2SActionEvaluationRequest,
    userId?: string,
  ): Promise<S2SAction> {
    await this.ensureLibrary(libraryId);
    const rows = await this.db
      .update(s2sAction)
      .set({
        evaluation: dto.evaluation,
        evaluatedAt: dto.evaluation ? new Date() : null,
        updatedAt: new Date(),
        ...(userId ? { updatedBy: userId } : {}),
      })
      .where(
        and(eq(s2sAction.id, actionId), eq(s2sAction.libraryId, libraryId)),
      )
      .returning();
    if (rows.length === 0) {
      throw new NotFoundException('动作不存在或已被删除');
    }
    return this.toActionView(rows[0]);
  }

  async removeAction(
    libraryId: string,
    actionId: string,
  ): Promise<DeleteS2SActionResponse> {
    await this.ensureLibrary(libraryId);
    const rows = await this.db
      .delete(s2sAction)
      .where(
        and(eq(s2sAction.id, actionId), eq(s2sAction.libraryId, libraryId)),
      )
      .returning({ id: s2sAction.id });
    if (rows.length === 0) {
      throw new NotFoundException('动作不存在或已被删除');
    }
    return { id: rows[0].id };
  }

  async importActions(
    libraryId: string,
    dto: ImportS2SActionsRequest,
    userId?: string,
  ): Promise<ImportS2SActionsResponse> {
    await this.ensureLibrary(libraryId);
    const existing = await this.db
      .select({ content: s2sAction.content })
      .from(s2sAction)
      .where(eq(s2sAction.libraryId, libraryId));
    const seen = new Set(existing.map((item) => item.content.trim()));
    const toInsert: string[] = [];
    for (const raw of dto.items) {
      const content = raw.trim();
      if (!content || seen.has(content)) {
        continue;
      }
      seen.add(content);
      toInsert.push(content);
    }
    const skipped = dto.items.length - toInsert.length;
    if (toInsert.length === 0) {
      return { imported: 0, skipped, items: [] };
    }
    const rows = await this.db
      .insert(s2sAction)
      .values(
        toInsert.map((content) => ({
          libraryId,
          content,
          ...(userId ? { createdBy: userId, updatedBy: userId } : {}),
        })),
      )
      .returning();
    return {
      imported: rows.length,
      skipped,
      items: rows.map((row) => this.toActionView(row)),
    };
  }
}
