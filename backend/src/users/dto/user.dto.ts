import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'أحمد محمد علي' })
  @IsString()
  @MinLength(2, { message: 'الاسم الكامل يجب أن يكون حرفين على الأقل.' })
  fullName!: string;

  @ApiProperty({ example: 'ops@movix.local' })
  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح.' })
  email!: string;

  @ApiPropertyOptional({ example: '771234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ minLength: 10 })
  @IsString()
  @MinLength(10, { message: 'كلمة المرور يجب أن تكون 10 أحرف على الأقل.' })
  password!: string;

  @ApiProperty({ enum: RoleCode })
  @IsEnum(RoleCode, { message: 'الدور الوظيفي غير صالح.' })
  roleCode!: RoleCode;
}

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'الاسم الكامل يجب أن يكون حرفين على الأقل.' })
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ enum: RoleCode })
  @IsOptional()
  @IsEnum(RoleCode, { message: 'الدور الوظيفي غير صالح.' })
  roleCode?: RoleCode;
}

export class UpdateUserStatusDto {
  @ApiProperty()
  @IsBoolean({ message: 'حالة الحساب يجب أن تكون قيمة منطقية.' })
  isActive!: boolean;
}

export class ListUsersQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(RoleCode)
  roleCode?: RoleCode;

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
