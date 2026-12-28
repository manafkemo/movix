import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesService } from './roles.service';

@ApiTags('Roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.OPERATIONS_MANAGER)
  @ApiOperation({ summary: 'List available management roles' })
  findAll() {
    return this.rolesService.findAll();
  }
}
