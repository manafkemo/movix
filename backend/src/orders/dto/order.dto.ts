import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateOrderDto {
  @ApiProperty({ example: 'محمد عبد الله' })
  @IsString()
  @MinLength(2, { message: 'اسم العميل يجب أن يكون حرفين على الأقل.' })
  customerName!: string;

  @ApiProperty({ example: '777123456' })
  @IsString()
  @MinLength(6, { message: 'رقم هاتف العميل غير صالح.' })
  customerPhone!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customerNotes?: string;

  @ApiProperty({ example: 'متجر الأناقة' })
  @IsString()
  @MinLength(2, { message: 'اسم المتجر يجب أن يكون حرفين على الأقل.' })
  storeName!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  storePhone?: string;

  @ApiProperty({ example: 'شارع الزبيري، جوار المستشفى' })
  @IsString()
  @MinLength(3, { message: 'عنوان الاستلام مطلوب.' })
  pickupAddress!: string;

  @ApiProperty({ example: 'حي حدة، شارع 14' })
  @IsString()
  @MinLength(3, { message: 'عنوان التوصيل مطلوب.' })
  deliveryAddress!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deliveryInstructions?: string;

  @ApiProperty({ example: 'ملابس' })
  @IsString()
  @MinLength(2, { message: 'فئة الطلب مطلوبة.' })
  category!: string;

  @ApiProperty({ example: 1000 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'رسوم التوصيل لا يمكن أن تكون سالبة.' })
  deliveryFee!: number;

  @ApiProperty({ example: 700 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'عمولة السائق لا يمكن أن تكون سالبة.' })
  driverCommission!: number;

  @ApiProperty({ example: 300 })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'عمولة الشركة لا يمكن أن تكون سالبة.' })
  companyCommission!: number;

  @ApiPropertyOptional({ enum: PaymentMethod, default: PaymentMethod.CASH_ON_DELIVERY })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({ enum: PaymentStatus, default: PaymentStatus.PENDING })
  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;

  @ApiPropertyOptional({ description: 'Optional active driver UUID to assign immediately' })
  @IsOptional()
  @IsUUID('4', { message: 'معرّف السائق غير صالح.' })
  assignedDriverId?: string;
}

export class UpdateOrderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  customerName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(6)
  customerPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customerNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  storeName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  storePhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  pickupAddress?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  deliveryAddress?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deliveryInstructions?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  deliveryFee?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  driverCommission?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  companyCommission?: number;

  @ApiPropertyOptional({ enum: PaymentMethod })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({ enum: PaymentStatus })
  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;
}

export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus })
  @IsEnum(OrderStatus, { message: 'حالة الطلب غير صالحة.' })
  status!: OrderStatus;
}

export class AssignOrderDriverDto {
  @ApiPropertyOptional({
    nullable: true,
    description: 'Driver UUID to assign, or null to unassign',
  })
  @IsOptional()
  @IsUUID('4', { message: 'معرّف السائق غير صالح.' })
  driverId?: string | null;
}

export class ListOrdersQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @IsOptional()
  @IsUUID('4')
  driverId?: string;

  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;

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
  limit?: number = 20;
}
