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
  AssignOrderDriverDto,
  CreateOrderDto,
  ListOrdersQueryDto,
  UpdateOrderDto,
  UpdateOrderStatusDto,
} from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('stats')
  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.OPERATIONS_MANAGER,
    RoleCode.ORDER_ENTRY,
    RoleCode.ACCOUNTANT,
  )
  @ApiOperation({ summary: 'Get real dashboard operational counts (orders & drivers)' })
  getStats() {
    return this.ordersService.getStats();
  }

  @Get()
  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.OPERATIONS_MANAGER,
    RoleCode.ORDER_ENTRY,
    RoleCode.ACCOUNTANT,
  )
  @ApiOperation({ summary: 'Search and filter orders' })
  findAll(@Query() query: ListOrdersQueryDto) {
    return this.ordersService.findAll(query);
  }

  @Get(':id')
  @Roles(
    RoleCode.SUPER_ADMIN,
    RoleCode.OPERATIONS_MANAGER,
    RoleCode.ORDER_ENTRY,
    RoleCode.ACCOUNTANT,
  )
  @ApiOperation({ summary: 'Get a single order with driver and creator details' })
  findOne(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.ordersService.findOne(id);
  }

  @Post()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER, RoleCode.ORDER_ENTRY)
  @ApiOperation({ summary: 'Manually register a new order (e.g., received via WhatsApp)' })
  create(@Body() dto: CreateOrderDto, @CurrentUser() actor: AuthUser, @Req() req: Request) {
    return this.ordersService.create(dto, actor, extractRequestMeta(req));
  }

  @Patch(':id')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER, RoleCode.ORDER_ENTRY)
  @ApiOperation({ summary: 'Update order details and configurable commissions' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateOrderDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.ordersService.update(id, dto, actor, extractRequestMeta(req));
  }

  @Patch(':id/status')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER, RoleCode.ORDER_ENTRY)
  @ApiOperation({ summary: 'Update order delivery status' })
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.ordersService.updateStatus(id, dto, actor, extractRequestMeta(req));
  }

  @Patch(':id/assign')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'Assign, reassign, or unassign a driver on an order' })
  assignDriver(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AssignOrderDriverDto,
    @CurrentUser() actor: AuthUser,
    @Req() req: Request,
  ) {
    return this.ordersService.assignDriver(id, dto, actor, extractRequestMeta(req));
  }
}
