import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';
import type { Request } from 'express';

import type {
  CreateAvatarLiveResponse,
  DeleteS2SActionLibraryResponse,
  DeleteS2SActionResponse,
  ImportS2SActionsResponse,
  S2SAction,
  S2SActionLibrary,
  S2SActionLibraryListResponse,
  S2SActionListResponse,
} from '@shared/api.interface';

import {
  CreateAvatarLiveDto,
  CreateS2SActionDto,
  CreateS2SActionLibraryDto,
  ImportS2SActionsDto,
  UpdateS2SActionDto,
  UpdateS2SActionEvaluationDto,
  UpdateS2SActionLibraryDto,
} from './s2s-action.dto';
import { S2sActionService } from './s2s-action.service';
import { S2sConfigService } from './s2s-config.service';
import { ViduService } from './vidu.service';

@Controller('api/s2s')
@NeedLogin()
export class S2sActionController {
  constructor(
    private readonly actionService: S2sActionService,
    private readonly configService: S2sConfigService,
    private readonly viduService: ViduService,
  ) {}

  @Get('action-libraries')
  async listLibraries(): Promise<S2SActionLibraryListResponse> {
    return this.actionService.listLibraries();
  }

  @Post('action-libraries')
  async createLibrary(
    @Body() dto: CreateS2SActionLibraryDto,
    @Req() req: Request,
  ): Promise<S2SActionLibrary> {
    return this.actionService.createLibrary(dto, req.userContext?.userId);
  }

  @Patch('action-libraries/:id')
  async updateLibrary(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateS2SActionLibraryDto,
    @Req() req: Request,
  ): Promise<S2SActionLibrary> {
    return this.actionService.updateLibrary(id, dto, req.userContext?.userId);
  }

  @Delete('action-libraries/:id')
  async removeLibrary(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<DeleteS2SActionLibraryResponse> {
    return this.actionService.removeLibrary(id);
  }

  @Get('action-libraries/:id/actions')
  async listActions(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<S2SActionListResponse> {
    return this.actionService.listActions(id);
  }

  @Post('action-libraries/:id/actions')
  async createAction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateS2SActionDto,
    @Req() req: Request,
  ): Promise<S2SAction> {
    return this.actionService.createAction(id, dto, req.userContext?.userId);
  }

  @Post('action-libraries/:id/actions/import')
  async importActions(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ImportS2SActionsDto,
    @Req() req: Request,
  ): Promise<ImportS2SActionsResponse> {
    return this.actionService.importActions(id, dto, req.userContext?.userId);
  }

  @Patch('action-libraries/:id/actions/:actionId')
  async updateAction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('actionId', new ParseUUIDPipe()) actionId: string,
    @Body() dto: UpdateS2SActionDto,
    @Req() req: Request,
  ): Promise<S2SAction> {
    return this.actionService.updateAction(
      id,
      actionId,
      dto,
      req.userContext?.userId,
    );
  }

  @Patch('action-libraries/:id/actions/:actionId/evaluation')
  async updateActionEvaluation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('actionId', new ParseUUIDPipe()) actionId: string,
    @Body() dto: UpdateS2SActionEvaluationDto,
    @Req() req: Request,
  ): Promise<S2SAction> {
    return this.actionService.updateActionEvaluation(
      id,
      actionId,
      dto,
      req.userContext?.userId,
    );
  }

  @Delete('action-libraries/:id/actions/:actionId')
  async removeAction(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('actionId', new ParseUUIDPipe()) actionId: string,
  ): Promise<DeleteS2SActionResponse> {
    return this.actionService.removeAction(id, actionId);
  }

  @Post('avatar-live')
  async createAvatarLive(
    @Body() dto: CreateAvatarLiveDto,
    @Req() req: Request,
  ): Promise<CreateAvatarLiveResponse> {
    const row = await this.configService.getRow(req.userContext?.userId);
    if (!row.viduApiKey) {
      throw new BadRequestException('未配置 Vidu API Key，请先在配置页填写');
    }
    const vidu = await this.viduService.createComponent(
      row,
      dto.avatarId.trim(),
      dto.viduModel,
    );
    return { liveId: vidu.liveId, vidu };
  }
}
