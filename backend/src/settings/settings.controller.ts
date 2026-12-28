import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser } from '../common/types/auth-user.type';
import { extractRequestMeta } from '../common/utils/request-meta.util';
import { UpdateSystemSettingsDto } from './settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.OPERATIONS_MANAGER,
    RoleCode.ORDER_ENTRY,
    RoleCode.ACCOUNTANT,
  )
  @ApiOperation({ summary: 'Get default currency and commission settings' })
  getSettings() {
    return this.settingsService.getSettings();
  }

  @Patch()
  @Roles(RoleCode.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update default currency and commission settings (Super Admin only)' })
  updateSettings(
    @Body() dto: UpdateSystemSettingsDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.settingsService.updateSettings(dto, actor, extractRequestMeta(req));
  }
}
