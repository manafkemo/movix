import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DriverEmploymentStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateDriverDto {
  @ApiProperty({ example: 'خالد أحمد السقاف' })
  @IsString()
  @MinLength(2, { message: 'اسم السائق يجب أن يكون حرفين على الأقل.' })
  fullName!: string;

  @ApiProperty({ example: '771234567' })
  @IsString()
  @MinLength(6, { message: 'رقم هاتف السائق غير صالح.' })
  phone!: string;

  @ApiPropertyOptional({ enum: DriverEmploymentStatus, default: DriverEmploymentStatus.ACTIVE })
  @IsOptional()
  @IsEnum(DriverEmploymentStatus, { message: 'الحالة الوظيفية غير صالحة.' })
  employmentStatus?: DriverEmploymentStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateDriverDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'اسم السائق يجب أن يكون حرفين على الأقل.' })
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'رقم هاتف السائق غير صالح.' })
  phone?: string;

  @ApiPropertyOptional({ enum: DriverEmploymentStatus })
  @IsOptional()
  @IsEnum(DriverEmploymentStatus, { message: 'الحالة الوظيفية غير صالحة.' })
  employmentStatus?: DriverEmploymentStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateDriverStatusDto {
  @ApiProperty()
  @IsBoolean({ message: 'حالة التفعيل يجب أن تكون قيمة منطقية.' })
  isActive!: boolean;
}

export class SetDriverPasswordDto {
  @ApiProperty({ minLength: 8 })
  @IsString({ message: 'كلمة المرور مطلوبة.' })
  @MinLength(8, { message: 'كلمة مرور السائق يجب أن تكون 8 أحرف على الأقل.' })
  password!: string;
}

export class ListDriversQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(DriverEmploymentStatus)
  employmentStatus?: DriverEmploymentStatus;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}
