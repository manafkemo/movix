import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { DriverAppController } from './driver-app.controller';
import { DriverAppService } from './driver-app.service';
import { DriverJwtStrategy } from './driver-jwt.strategy';

@Module({
  imports: [PassportModule, JwtModule.register({})],
  controllers: [DriverAppController],
  providers: [DriverAppService, DriverJwtStrategy],
})
export class DriverAppModule {}
