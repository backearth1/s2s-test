import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import {
  S2S_REFERENCE_KINDS,
  type CreateS2SReferenceAssetRequest,
} from '@shared/api.interface';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class CreateS2SReferenceAssetDto
  implements CreateS2SReferenceAssetRequest
{
  @Transform(trimString)
  @IsString()
  @IsIn(S2S_REFERENCE_KINDS)
  kind!: 'garment' | 'object' | 'background';

  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  bucketId!: string;

  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  filePath!: string;

  @IsInt()
  @Min(0)
  @Max(16 * 1024 * 1024)
  sizeBytes!: number;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(1000)
  userText?: string;
}
