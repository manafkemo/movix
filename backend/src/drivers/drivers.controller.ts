import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AuthUser } from '../common/types/auth-user.type';
import { extractRequestMeta } from '../common/utils/request-meta.util';
import {
  CreateDriverDto,
  ListDriversQueryDto,
  SetDriverPasswordDto,
  UpdateDriverDto,
  UpdateDriverStatusDto,
} from './dto/driver.dto';
import { DriversService } from './drivers.service';

@ApiTags('Drivers')
@ApiBearerAuth()
@Controller('drivers')
export class DriversController {
  constructor(private readonly driversService: DriversService) {}

  @Get()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER, RoleCode.ORDER_ENTRY)
  @ApiOperation({ summary: 'List drivers with order workload counts' })
  findAll(@Query() query: ListDriversQueryDto) {
    return this.driversService.findAll(query);
  }

  @Get(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER, RoleCode.ORDER_ENTRY)
  @ApiOperation({ summary: 'Get driver details and workload summary' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.driversService.findOne(id);
  }

  @Post()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Create a new driver' })
  create(@Body() dto: CreateDriverDto, @CurrentUser() actor: AuthUser, @Req() req: Request) {
    return this.driversService.create(dto, actor, extractRequestMeta(req));
  }

  @Patch(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Update driver information' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateDriverDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.driversService.update(id, dto, actor, extractRequestMeta(req));
  }

  @Patch(':id/status')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Activate or deactivate a driver' })
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateDriverStatusDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.driversService.updateStatus(id, dto, actor, extractRequestMeta(req));
  }

  @Patch(':id/password')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Set or reset a driver mobile app login password' })
  setPassword(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetDriverPasswordDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.driversService.setPassword(id, dto.password, actor, extractRequestMeta(req));
  }
}
