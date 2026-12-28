import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export const DRIVER_ALLOWED_STATUSES = [
  OrderStatus.ASSIGNED,
  OrderStatus.ACCEPTED,
  OrderStatus.ON_THE_WAY_TO_PICKUP,
  OrderStatus.PICKED_UP,
  OrderStatus.ON_THE_WAY_TO_CUSTOMER,
  OrderStatus.DELIVERED,
  OrderStatus.FAILED,
  OrderStatus.RETURNED,
] as const;

export class DriverLoginDto {
  @ApiProperty({ example: '771234567' })
  @IsString({ message: 'يرجى إدخال رقم الهاتف.' })
  @MinLength(6, { message: 'رقم الهاتف غير صالح.' })
  phone!: string;

  @ApiProperty({ minLength: 8 })
  @IsString({ message: 'يرجى إدخال كلمة المرور.' })
  @MinLength(8, { message: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' })
  password!: string;
}

export class DriverListOrdersQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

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
  limit?: number = 25;
}

export class DriverUpdateOrderStatusDto {
  @ApiProperty({ enum: DRIVER_ALLOWED_STATUSES })
  @IsIn(DRIVER_ALLOWED_STATUSES, {
    message: 'الحالة المختارة غير مسموح بها لتطبيق السائق.',
  })
  status!: OrderStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deliveryNote?: string;
}
