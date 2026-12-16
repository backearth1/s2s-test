import { Module } from '@nestjs/common';

import { S2sConfigService } from './s2s-config.service';
import { S2sSessionService } from './s2s-session.service';
import { S2sController } from './s2s.controller';
import { QwenService } from './qwen.service';
import { ViduService } from './vidu.service';

@Module({
  controllers: [S2sController],
  providers: [S2sConfigService, S2sSessionService, QwenService, ViduService],
  exports: [S2sConfigService, QwenService, ViduService],
})
export class S2sModule {}
