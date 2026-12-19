import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';
import type { Request } from 'express';

import type {
  DeleteS2SReferenceAssetResponse,
  S2SReferenceAsset,
  S2SReferenceAssetDataResponse,
  S2SReferenceAssetListResponse,
} from '@shared/api.interface';

import { CreateS2SReferenceAssetDto } from './s2s-reference.dto';
import { S2sReferenceService } from './s2s-reference.service';

@Controller('api/s2s')
@NeedLogin()
export class S2sReferenceController {
  constructor(private readonly referenceService: S2sReferenceService) {}

  @Get('reference-images')
  async listReferenceImages(): Promise<S2SReferenceAssetListResponse> {
    return this.referenceService.list();
  }

  @Get('reference-images/:id/data')
  async getReferenceImageData(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<S2SReferenceAssetDataResponse> {
    return this.referenceService.getDataUri(id);
  }

  @Post('reference-images')
  async createReferenceImage(
    @Body() dto: CreateS2SReferenceAssetDto,
    @Req() req: Request,
  ): Promise<S2SReferenceAsset> {
    return this.referenceService.create(dto, req.userContext?.userId);
  }

  @Delete('reference-images/:id')
  async removeReferenceImage(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<DeleteS2SReferenceAssetResponse> {
    return this.referenceService.remove(id);
  }
}
