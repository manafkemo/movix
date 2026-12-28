import { Controller, Get, Header, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser } from '../common/types/auth-user.type';
import { ExportReportQueryDto, ReportFilterQueryDto } from './reports.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('operational')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER, RoleCode.ACCOUNTANT)
  @ApiOperation({ summary: 'Operational orders report grouped by day/week/month' })
  getOperational(@Query() query: ReportFilterQueryDto) {
    return this.reportsService.getOperationalReport(query);
  }

  @Get('financial')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ACCOUNTANT)
  @ApiOperation({ summary: 'Financial revenue & commissions report (Super Admin / Accountant)' })
  getFinancial(@Query() query: ReportFilterQueryDto) {
    return this.reportsService.getFinancialReport(query);
  }

  @Get('drivers')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER, RoleCode.ACCOUNTANT)
  @ApiOperation({ summary: 'Driver performance metrics report' })
  getDrivers(@Query() query: ReportFilterQueryDto) {
    return this.reportsService.getDriverPerformanceReport(query);
  }

  @Get('export')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER, RoleCode.ACCOUNTANT)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiOperation({ summary: 'Export report as Excel-friendly UTF-8 BOM CSV' })
  async exportCsv(
    @Query() query: ExportReportQueryDto,
    @CurrentUser() actor: AuthUser,
    @Res() res: Response,
  ) {
    const { filename, csv } = await this.reportsService.exportCsv(query, actor);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
}
