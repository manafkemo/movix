import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { extractRequestMeta } from '../common/utils/request-meta.util';
import {
  DriverListOrdersQueryDto,
  DriverLoginDto,
  DriverUpdateOrderStatusDto,
} from './driver-app.dto';
import { DriverAppService } from './driver-app.service';
import { DriverAuthGuard } from './driver-auth.guard';
import { AuthenticatedDriver } from './driver-jwt.strategy';

// All routes use @Public() to bypass the admin JwtAuthGuard, and protected endpoints
// explicitly enforce the isolated DriverAuthGuard (type: 'driver-access').
@ApiTags('Driver Mobile App')
@Public()
@Controller('driver-app')
export class DriverAppController {
  constructor(private readonly driverAppService: DriverAppService) {}

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Driver login with phone number and password' })
  login(@Body() dto: DriverLoginDto, @Req() req: Request) {
    return this.driverAppService.login(dto, extractRequestMeta(req));
  }

  @Get('me')
  @UseGuards(DriverAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated driver profile' })
  me(@Req() req: Request & { user: AuthenticatedDriver }) {
    return this.driverAppService.me(req.user);
  }

  @Get('dashboard')
  @UseGuards(DriverAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get real dashboard counts and earnings for current driver' })
  dashboard(@Req() req: Request & { user: AuthenticatedDriver }) {
    return this.driverAppService.getDashboard(req.user);
  }

  @Get('orders')
  @UseGuards(DriverAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List only orders assigned to the authenticated driver' })
  listOrders(
    @Req() req: Request & { user: AuthenticatedDriver },
    @Query() query: DriverListOrdersQueryDto,
  ) {
    return this.driverAppService.listOrders(req.user, query);
  }

  @Get('orders/:id')
  @UseGuards(DriverAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get single assigned order details' })
  getOrder(
    @Req() req: Request & { user: AuthenticatedDriver },
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.driverAppService.getOrder(req.user, id);
  }

  @Patch('orders/:id/status')
  @UseGuards(DriverAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update status across the 8-step driver workflow' })
  updateStatus(
    @Req() req: Request & { user: AuthenticatedDriver },
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: DriverUpdateOrderStatusDto,
  ) {
    return this.driverAppService.updateOrderStatus(req.user, id, dto, extractRequestMeta(req));
  }

  @Get('finance')
  @UseGuards(DriverAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated driver financial summary and settlements' })
  finance(@Req() req: Request & { user: AuthenticatedDriver }) {
    return this.driverAppService.getFinance(req.user);
  }
}
