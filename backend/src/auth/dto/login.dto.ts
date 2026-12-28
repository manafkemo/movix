import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@movix.local' })
  @IsEmail({}, { message: 'يرجى إدخال بريد إلكتروني صحيح.' })
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString({ message: 'يرجى إدخال كلمة المرور.' })
  @MinLength(8, { message: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.' })
  password!: string;
}
