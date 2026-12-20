import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  NotFoundException,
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
  S2SLlmChatResponse,
  S2SOfflineVideoConfig,
  S2SReferenceImageRuleConfig,
  S2SPersona,
  S2SPersonaListResponse,
  S2SSessionDetail,
  S2SSessionListResponse,
  S2STestResult,
  S2STtsSynthesizeResponse,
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
  S2SLlmChatDto,
  S2STestDto,
  S2STtsSynthesizeDto,
  UpdateS2SConfigDto,
  UpdateS2SPersonaDto,
  UpdateS2SSessionDto,
} from './s2s.dto';
import { S2sConfigService } from './s2s-config.service';
import { S2sPersonaService } from './s2s-persona.service';
import { S2sSessionService } from './s2s-session.service';
import { LlmTtsService } from './llm-tts.service';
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
    private readonly llmTtsService: LlmTtsService,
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
    if (dto.target === 'qwen') {
      return this.qwenService.testConnection(row);
    }
    return this.llmTtsService.testConnection(row, dto.target);
  }

  @Post('llm/chat')
  async chatLlm(
    @Body() dto: S2SLlmChatDto,
    @Req() req: Request,
  ): Promise<S2SLlmChatResponse> {
    const row = await this.configService.getRow(req.userContext?.userId);
    return this.llmTtsService.chat(row, dto);
  }

  @Post('tts/synthesize')
  async synthesizeTts(
    @Body() dto: S2STtsSynthesizeDto,
    @Req() req: Request,
  ): Promise<S2STtsSynthesizeResponse> {
    const row = await this.configService.getRow(req.userContext?.userId);
    return this.llmTtsService.synthesize(row, dto);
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
    const personaId = dto.personaId.trim();
    const persona = await this.personaService.findRow(personaId);
    if (!persona) {
      throw new NotFoundException('所选人设不存在或已被删除，请重新选择人设');
    }
    const avatarId = persona.avatarId.trim();
    if (!avatarId) {
      throw new BadRequestException('所选人设还没有绑定数字人形象，请先到人设库补充');
    }
    const avatarLabel = persona.avatarLabel.trim() || avatarId;
    const idleMotions = this.personaService.resolveIdleMotions(persona);
    const idleMotionOptions = {
      idleMotions,
      idleMotionEnabled: row.idleMotionEnabled,
      idleMotionSource: row.idleMotionSource,
      idleMotionInterval: row.idleMotionInterval,
      idleMotionRestAfter: row.idleMotionRestAfter,
    };
    const agentOverrides = {
      persona: persona.persona.trim(),
      intentActionEnabled: persona.intentActionEnabled,
      intentActionDescription: (persona.intentActionDescription ?? '').trim(),
    };

    if (dto.engine === 'llm-tts') {
      if (!this.llmTtsService.hasLlmCredentials(row)) {
        throw new BadRequestException('未配置 LLM API Key，请先在配置页填写');
      }
      if (!this.llmTtsService.hasTtsCredentials(row)) {
        throw new BadRequestException(
          '未配置 MiniMax TTS API Key，请先在配置页填写',
        );
      }
      const minimaxVoiceId = (persona.minimaxVoiceId ?? '').trim();
      if (!minimaxVoiceId) {
        throw new BadRequestException(
          '所选人设未填写 MiniMax TTS 音色，请先到人设库补充',
        );
      }
      const [offlineVideos, actionLibraryRules, referenceImageRules] =
        await Promise.all([
          this.personaService.resolveOfflineVideos(persona),
          this.personaService.resolveActionLibraryRules(persona),
          this.personaService.resolveReferenceImageRules(persona),
        ]);
      const agent = this.qwenService.buildAgentConfig({
        ...agentOverrides,
        offlineVideos,
        actionLibraryRules,
        referenceImageRules,
        llmTts: true,
      });
      const vidu = await this.viduService.createComponent(
        row,
        avatarId,
        dto.viduModel,
        idleMotionOptions,
      );
      const sessionId = await this.sessionService.create({
        engine: 'llm-tts',
        liveId: vidu.liveId,
        avatarId,
        avatarLabel,
        voice: minimaxVoiceId,
        userId: req.userContext?.userId,
      });
      this.logger.log(`会话已创建 session=${sessionId} live=${vidu.liveId}`);
      return {
        sessionId,
        liveId: vidu.liveId,
        engine: 'llm-tts',
        vidu,
        llm: {
          model: row.llmModel.trim(),
          instructions: agent.instructions,
          tools: agent.tools,
          temperature: 0.7,
        },
        tts: {
          model: row.minimaxTtsModel.trim(),
          voiceId: minimaxVoiceId,
          sampleRate: 24000,
        },
        offlineVideos,
        actionLibraryRules,
        referenceImageRules,
      };
    }

    if (!this.qwenService.hasCredentials(row)) {
      throw new BadRequestException(
        '未配置 Qwen API Key，或阿里云百炼缺少业务空间 ID',
      );
    }
    const voice = persona.voice.trim() || 'Tina';
    const voiceError = qwenRealtimeVoiceRejection(voice);
    if (voiceError) {
      throw new BadRequestException(voiceError);
    }
    const [offlineVideos, actionLibraryRules, referenceImageRules] =
      await Promise.all([
        this.personaService.resolveOfflineVideos(persona),
        this.personaService.resolveActionLibraryRules(persona),
        this.personaService.resolveReferenceImageRules(persona),
      ]);
    const qwen = this.qwenService.buildRealtimeConfig(row, {
      ...agentOverrides,
      voice,
      offlineVideos,
      actionLibraryRules,
      referenceImageRules,
    });
    const vidu = await this.viduService.createComponent(
      row,
      avatarId,
      dto.viduModel,
      idleMotionOptions,
    );
    const sessionId = await this.sessionService.create({
      engine: 'qwen',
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
      engine: 'qwen',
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
