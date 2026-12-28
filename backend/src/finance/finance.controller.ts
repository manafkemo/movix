import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser } from '../common/types/auth-user.type';
import { extractRequestMeta } from '../common/utils/request-meta.util';
import { CreateSettlementDto, ListSettlementsQueryDto } from './finance.dto';
import { FinanceService } from './finance.service';

@ApiTags('Finance')
@ApiBearerAuth()
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('summary')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ACCOUNTANT, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get real company financial summary' })
  getSummary() {
    return this.financeService.getSummary();
  }

  @Get('drivers')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ACCOUNTANT, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Get per-driver financial balances' })
  getDriverBalances() {
    return this.financeService.getDriverBalances();
  }

  @Get('settlements')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ACCOUNTANT, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'List driver cash settlement history' })
  listSettlements(@Query() query: ListSettlementsQueryDto) {
    return this.financeService.listSettlements(query);
  }

  @Post('settlements')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ACCOUNTANT)
  @ApiOperation({ summary: 'Record a cash settlement for a driver (Super Admin / Accountant)' })
  recordSettlement(
    @Body() dto: CreateSettlementDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.financeService.recordSettlement(dto, actor, extractRequestMeta(req));
  }
}
