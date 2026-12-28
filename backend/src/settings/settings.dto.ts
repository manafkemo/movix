import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class UpdateSystemSettingsDto {
  @ApiPropertyOptional({ example: 'YER' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional({ example: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'رسوم التوصيل الافتراضية لا يمكن أن تكون سالبة.' })
  defaultDeliveryFee?: number;

  @ApiPropertyOptional({ example: 700 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'عمولة السائق الافتراضية لا يمكن أن تكون سالبة.' })
  defaultDriverCommission?: number;

  @ApiPropertyOptional({ example: 300 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'عمولة الشركة الافتراضية لا يمكن أن تكون سالبة.' })
  defaultCompanyCommission?: number;
}
