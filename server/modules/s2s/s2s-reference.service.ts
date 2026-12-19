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
import { desc, eq } from 'drizzle-orm';

import { s2sReferenceImage } from '@server/database/schema';
import {
  isS2SReferenceKind,
  type CreateS2SReferenceAssetRequest,
  type DeleteS2SReferenceAssetResponse,
  type S2SReferenceAsset,
  type S2SReferenceAssetDataResponse,
  type S2SReferenceAssetListResponse,
} from '@shared/api.interface';

type S2SReferenceImageRow = typeof s2sReferenceImage.$inferSelect;

const LIST_LIMIT = 200;
const PREVIEW_URL_TTL_SEC = 21600;

function inferMimeType(fileName: string): string {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (extension === 'jpg' || extension === 'jpeg') {
    return 'image/jpeg';
  }
  if (extension === 'webp') {
    return 'image/webp';
  }
  return 'image/png';
}

@Injectable()
export class S2sReferenceService {
  private readonly logger = new Logger(S2sReferenceService.name);

  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly fileService: FileService,
  ) {}

  private async toView(row: S2SReferenceImageRow): Promise<S2SReferenceAsset> {
    let previewUrl = '';
    try {
      previewUrl = await this.fileService
        .from(row.bucketId)
        .createSignedUrl(row.filePath, PREVIEW_URL_TTL_SEC);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`参考图签名失败 ${row.id}: ${message}`);
    }
    return {
      id: row.id,
      kind: isS2SReferenceKind(row.kind) ? row.kind : 'garment',
      fileName: row.fileName,
      sizeBytes: row.sizeBytes,
      userText: row.userText,
      previewUrl,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : '',
      updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : '',
    };
  }

  async list(): Promise<S2SReferenceAssetListResponse> {
    const rows = await this.db
      .select()
      .from(s2sReferenceImage)
      .orderBy(desc(s2sReferenceImage.updatedAt))
      .limit(LIST_LIMIT);
    const items = await Promise.all(rows.map((row) => this.toView(row)));
    return { items };
  }

  async create(
    dto: CreateS2SReferenceAssetRequest,
    userId?: string,
  ): Promise<S2SReferenceAsset> {
    if (!isS2SReferenceKind(dto.kind)) {
      throw new BadRequestException('不支持的参考图类型');
    }
    const fileName = dto.fileName.trim();
    const bucketId = dto.bucketId.trim();
    const filePath = dto.filePath.trim();
    if (!fileName || !bucketId || !filePath) {
      throw new BadRequestException('参考图文件信息不完整');
    }
    const rows = await this.db
      .insert(s2sReferenceImage)
      .values({
        kind: dto.kind,
        fileName,
        bucketId,
        filePath,
        sizeBytes: Math.max(0, Math.round(dto.sizeBytes)),
        userText: (dto.userText ?? '').trim(),
        ...(userId ? { createdBy: userId, updatedBy: userId } : {}),
      })
      .returning();
    return this.toView(rows[0]);
  }

  async getDataUri(id: string): Promise<S2SReferenceAssetDataResponse> {
    const rows = await this.db
      .select()
      .from(s2sReferenceImage)
      .where(eq(s2sReferenceImage.id, id))
      .limit(1);
    if (rows.length === 0) {
      throw new NotFoundException('参考图不存在或已被删除');
    }
    const row = rows[0];
    try {
      const result = await this.fileService
        .from(row.bucketId)
        .download(row.filePath);
      const blob = result.content;
      const buffer = Buffer.from(await blob.arrayBuffer());
      const mimeType = blob.type || inferMimeType(row.fileName);
      return {
        dataUri: `data:${mimeType};base64,${buffer.toString('base64')}`,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`参考图读取失败 ${row.id}: ${message}`);
      throw new BadGatewayException('参考图读取失败，请重新上传');
    }
  }

  async remove(id: string): Promise<DeleteS2SReferenceAssetResponse> {
    const rows = await this.db
      .delete(s2sReferenceImage)
      .where(eq(s2sReferenceImage.id, id))
      .returning();
    if (rows.length === 0) {
      throw new NotFoundException('参考图不存在或已被删除');
    }
    const row = rows[0];
    try {
      await this.fileService.from(row.bucketId).remove([row.filePath]);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`参考图文件清理失败 ${row.id}: ${message}`);
    }
    return { id: row.id };
  }
}
