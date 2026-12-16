import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/fullstack-nestjs-core';
import { desc, eq } from 'drizzle-orm';

import { s2sPersona } from '@server/database/schema';
import type {
  CreateS2SPersonaRequest,
  DeleteS2SPersonaResponse,
  S2SPersona,
  S2SPersonaListResponse,
  UpdateS2SPersonaRequest,
} from '@shared/api.interface';

export type S2SPersonaRow = typeof s2sPersona.$inferSelect;

@Injectable()
export class S2sPersonaService {
  constructor(@Inject(PG_DATABASE) private readonly db: PostgresJsDatabase) {}

  private toView(row: S2SPersonaRow): S2SPersona {
    return {
      id: row.id,
      name: row.name,
      avatarId: row.avatarId,
      avatarLabel: row.avatarLabel,
      voice: row.voice,
      persona: row.persona,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : '',
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : '',
    };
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
