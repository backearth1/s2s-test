import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

import {
  S2S_ACTION_EVALUATIONS,
  S2S_VIDU_MODELS,
  type CreateAvatarLiveRequest,
  type CreateS2SActionLibraryRequest,
  type CreateS2SActionRequest,
  type ImportS2SActionsRequest,
  type UpdateS2SActionLibraryRequest,
  type UpdateS2SActionEvaluationRequest,
  type UpdateS2SActionRequest,
} from '@shared/api.interface';

const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimStringArray = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value)
    ? value.map((item: unknown) =>
        typeof item === 'string' ? item.trim() : item,
      )
    : value;

export class CreateS2SActionLibraryDto
  implements CreateS2SActionLibraryRequest
{
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;
}

export class UpdateS2SActionLibraryDto
  implements UpdateS2SActionLibraryRequest
{
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;
}

export class CreateS2SActionDto implements CreateS2SActionRequest {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  content!: string;
}

export class UpdateS2SActionDto implements UpdateS2SActionRequest {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  content!: string;
}

export class UpdateS2SActionEvaluationDto
  implements UpdateS2SActionEvaluationRequest
{
  @ValidateIf((_object: unknown, value: unknown) => value !== null)
  @IsIn(S2S_ACTION_EVALUATIONS)
  evaluation!: 'good' | 'bad' | null;
}

export class ImportS2SActionsDto implements ImportS2SActionsRequest {
  @Transform(trimStringArray)
  @IsArray()
  @ArrayMaxSize(300)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  items!: string[];
}

export class CreateAvatarLiveDto implements CreateAvatarLiveRequest {
  @Transform(trimString)
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  avatarId!: string;

  @Transform(trimString)
  @IsString()
  @IsIn(S2S_VIDU_MODELS)
  viduModel!: 'vidu-s2' | 'vidu-s3';
}
