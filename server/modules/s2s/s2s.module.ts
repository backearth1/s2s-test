import { Module } from '@nestjs/common';

import { S2sActionController } from './s2s-action.controller';
import { S2sActionService } from './s2s-action.service';
import { S2sReferenceController } from './s2s-reference.controller';
import { S2sReferenceService } from './s2s-reference.service';
import { S2sConfigService } from './s2s-config.service';
import { S2sPersonaService } from './s2s-persona.service';
import { S2sSessionService } from './s2s-session.service';
import { S2sController } from './s2s.controller';
import { LlmTtsService } from './llm-tts.service';
import { QwenService } from './qwen.service';
import { ViduService } from './vidu.service';

@Module({
  controllers: [S2sController, S2sActionController, S2sReferenceController],
  providers: [
    S2sActionService,
    S2sReferenceService,
    S2sConfigService,
    S2sPersonaService,
    S2sSessionService,
    LlmTtsService,
    QwenService,
    ViduService,
  ],
  exports: [
    S2sConfigService,
    S2sPersonaService,
    LlmTtsService,
    QwenService,
    ViduService,
  ],
})
export class S2sModule {}
