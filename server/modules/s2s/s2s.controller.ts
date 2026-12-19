import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { NeedLogin } from '@lark-apaas/fullstack-nestjs-core';
import type { Request } from 'express';

import { qwenRealtimeVoiceRejection } from '@shared/api.interface';
import type {
  CloneS2SVoiceResponse,
  CreateS2SSessionResponse,
  DeleteS2SPersonaResponse,
  QwenSdpResponse,
  S2SActionLibraryRuleConfig,
  S2SAvatarListResponse,
  S2SConfigView,
  S2SOfflineVideoConfig,
  S2SReferenceImageRuleConfig,
  S2SPersona,
  S2SPersonaListResponse,
  S2SSessionDetail,
  S2SSessionListResponse,
  S2STestResult,
  S2SVoiceListResponse,
  UpdateS2SConfigRequest,
  UpdateS2SSessionRequest,
} from '@shared/api.interface';

import {
  CloneS2SVoiceDto,
  CreateS2SPersonaDto,
  CreateS2SSessionDto,
  ListSessionsQueryDto,
  QwenSdpDto,
  S2STestDto,
  UpdateS2SConfigDto,
  UpdateS2SPersonaDto,
  UpdateS2SSessionDto,
} from './s2s.dto';
import { S2sConfigService } from './s2s-config.service';
import { S2sPersonaService } from './s2s-persona.service';
import { S2sSessionService } from './s2s-session.service';
import { QwenService } from './qwen.service';
import { ViduService } from './vidu.service';

@Controller('api/s2s')
@NeedLogin()
export class S2sController {
  private readonly logger = new Logger(S2sController.name);

  constructor(
    private readonly configService: S2sConfigService,
    private readonly personaService: S2sPersonaService,
    private readonly viduService: ViduService,
    private readonly qwenService: QwenService,
    private readonly sessionService: S2sSessionService,
  ) {}

  @Get('config')
  async getConfig(@Req() req: Request): Promise<S2SConfigView> {
    return this.configService.getConfigView(req.userContext?.userId);
  }

  @Put('config')
  async updateConfig(
    @Body() dto: UpdateS2SConfigDto,
    @Req() req: Request,
  ): Promise<S2SConfigView> {
    const userId = req.userContext?.userId;
    return this.configService.update(dto as UpdateS2SConfigRequest, userId);
  }

  @Post('config/test')
  async testConfig(
    @Body() dto: S2STestDto,
    @Req() req: Request,
  ): Promise<S2STestResult> {
    const row = await this.configService.getRow(req.userContext?.userId);
    if (dto.target === 'vidu') {
      return this.viduService.testConnection(row);
    }
    return this.qwenService.testConnection(row);
  }

  @Get('avatars')
  async listAvatars(@Req() req: Request): Promise<S2SAvatarListResponse> {
    const row = await this.configService.getRow(req.userContext?.userId);
    return this.viduService.listAvatars(row);
  }

  @Get('personas')
  async listPersonas(): Promise<S2SPersonaListResponse> {
    return this.personaService.list();
  }

  @Post('personas')
  async createPersona(
    @Body() dto: CreateS2SPersonaDto,
    @Req() req: Request,
  ): Promise<S2SPersona> {
    return this.personaService.create(dto, req.userContext?.userId);
  }

  @Put('personas/:id')
  async updatePersona(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateS2SPersonaDto,
    @Req() req: Request,
  ): Promise<S2SPersona> {
    return this.personaService.update(id, dto, req.userContext?.userId);
  }

  @Delete('personas/:id')
  async deletePersona(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<DeleteS2SPersonaResponse> {
    return this.personaService.remove(id);
  }

  @Get('voices')
  async listVoices(@Req() req: Request): Promise<S2SVoiceListResponse> {
    const row = await this.configService.getRow(req.userContext?.userId);
    return this.qwenService.listVoices(row);
  }

  @Post('voices/clone')
  async cloneVoice(
    @Body() dto: CloneS2SVoiceDto,
    @Req() req: Request,
  ): Promise<CloneS2SVoiceResponse> {
    const row = await this.configService.getRow(req.userContext?.userId);
    return this.qwenService.cloneVoice(row, dto);
  }

  @Post('voices/preview-sdp')
  async previewSdp(
    @Body() dto: QwenSdpDto,
    @Req() req: Request,
  ): Promise<QwenSdpResponse> {
    const row = await this.configService.getRow(req.userContext?.userId);
    const sdp = await this.qwenService.exchangeSdp(row, dto.sdp);
    return { sdp };
  }

  @Post('sessions')
  async startSession(
    @Body() dto: CreateS2SSessionDto,
    @Req() req: Request,
  ): Promise<CreateS2SSessionResponse> {
    const row = await this.configService.getRow(req.userContext?.userId);
    if (!row.viduApiKey) {
      throw new BadRequestException('未配置 Vidu API Key，请先在配置页填写');
    }
    if (!this.qwenService.hasCredentials(row)) {
      throw new BadRequestException(
        '未配置 Qwen API Key，或阿里云百炼缺少业务空间 ID',
      );
    }
    const avatarId = (dto.avatarId ?? row.avatarId ?? '').trim();
    if (!avatarId) {
      throw new BadRequestException('还没有数字人形象，请先从 Vidu 形象库选择一个');
    }
    const voice = (dto.voice ?? row.qwenVoice).trim() || 'Tina';
    const voiceError = qwenRealtimeVoiceRejection(voice);
    if (voiceError) {
      throw new BadRequestException(voiceError);
    }
    const avatarLabel =
      (dto.avatarLabel ?? '').trim() ||
      (avatarId === row.avatarId ? (row.avatarLabel ?? '') : '') ||
      avatarId;

    let offlineVideos: S2SOfflineVideoConfig[] = [];
    let actionLibraryRules: S2SActionLibraryRuleConfig[] = [];
    let referenceImageRules: S2SReferenceImageRuleConfig[] = [];
    const personaId = dto.personaId?.trim();
    if (personaId) {
      const persona = await this.personaService.findRow(personaId);
      if (persona) {
        offlineVideos = await this.personaService.resolveOfflineVideos(persona);
        actionLibraryRules =
          await this.personaService.resolveActionLibraryRules(persona);
        referenceImageRules =
          await this.personaService.resolveReferenceImageRules(persona);
      }
    }

    const qwen = this.qwenService.buildRealtimeConfig(row, {
      voice,
      persona: dto.persona,
      offlineVideos,
      actionLibraryRules,
      referenceImageRules,
    });

    const vidu = await this.viduService.createComponent(
      row,
      avatarId,
      dto.viduModel,
    );
    const sessionId = await this.sessionService.create({
      engine: dto.engine,
      liveId: vidu.liveId,
      avatarId,
      avatarLabel,
      voice,
      userId: req.userContext?.userId,
    });
    this.logger.log(`会话已创建 session=${sessionId} live=${vidu.liveId}`);

    return {
      sessionId,
      liveId: vidu.liveId,
      vidu,
      qwen,
      offlineVideos,
      actionLibraryRules,
      referenceImageRules,
    };
  }

  @Post('sessions/:id/qwen-sdp')
  async exchangeSdp(
    @Param('id') id: string,
    @Body() dto: QwenSdpDto,
    @Req() req: Request,
  ): Promise<QwenSdpResponse> {
    await this.sessionService.ensureExists(id);
    const row = await this.configService.getRow(req.userContext?.userId);
    const sdp = await this.qwenService.exchangeSdp(row, dto.sdp);
    return { sdp };
  }

  @Patch('sessions/:id')
  async updateSession(
    @Param('id') id: string,
    @Body() dto: UpdateS2SSessionDto,
  ): Promise<S2SSessionDetail> {
    return this.sessionService.update(id, dto as UpdateS2SSessionRequest);
  }

  @Post('sessions/:id/stop')
  async stopSession(
    @Param('id') id: string,
    @Body() dto?: UpdateS2SSessionDto,
  ): Promise<S2SSessionDetail> {
    await this.sessionService.ensureExists(id);
    const payload: UpdateS2SSessionRequest = {
      ...(dto as UpdateS2SSessionRequest | undefined),
      status: 'ended',
    };
    return this.sessionService.update(id, payload);
  }

  @Get('sessions')
  async listSessions(@Query() query: ListSessionsQueryDto): Promise<S2SSessionListResponse> {
    return this.sessionService.list({
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
      status: query.status,
    });
  }

  @Get('sessions/:id')
  async getSession(@Param('id') id: string): Promise<S2SSessionDetail> {
    return this.sessionService.detail(id);
  }
}
