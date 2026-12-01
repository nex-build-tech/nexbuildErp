import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/auth.decorators';
import { UsersService, CurrentUserPayload } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({
    summary:
      'List users (Super Admin: all users with tenant info; Admin: only his tenant lower-role users)',
  })
  async findAll(
    @CurrentUser() caller: CurrentUserPayload,
    @Query('tenantId') tenantId?: string,
    @Query('search') search?: string,
    @Query('roleId') roleId?: string,
    @Query('status') status?: string,
  ) {
    return this.usersService.findAll(caller, {
      tenantId: tenantId ? Number(tenantId) : undefined,
      search,
      roleId: roleId ? Number(roleId) : undefined,
      status,
    });
  }

  @Get('roles')
  @ApiOperation({
    summary: 'Get assignable roles (Admin: lower roles only; Super Admin: all roles)',
  })
  async getAssignableRoles(
    @CurrentUser() caller: CurrentUserPayload,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.usersService.getAssignableRoles(
      caller,
      tenantId ? Number(tenantId) : undefined,
    );
  }

  @Get('tenants')
  @ApiOperation({ summary: 'Get list of tenants for filter (Super Admin only)' })
  async getTenants(@CurrentUser() caller: CurrentUserPayload) {
    return this.usersService.getTenants(caller);
  }

  @Get('quota')
  @ApiOperation({ summary: 'Get current tenant tier, user limit, and active seat quota' })
  async getTenantQuota(
    @CurrentUser() caller: CurrentUserPayload,
    @Query('tenantId') tenantId?: string,
  ) {
    return this.usersService.getTenantQuota(
      caller,
      tenantId ? Number(tenantId) : undefined,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user details by ID' })
  async findOne(
    @CurrentUser() caller: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.usersService.findOne(caller, id);
  }

  @Post()
  @ApiOperation({
    summary:
      'Create new user (Admin can only create lower roles in his tenant; Super Admin can create anywhere)',
  })
  async create(
    @CurrentUser() caller: CurrentUserPayload,
    @Body() dto: CreateUserDto,
  ) {
    return this.usersService.create(caller, dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Update user (Admin can only update lower roles in his tenant; cannot promote to Admin)',
  })
  async update(
    @CurrentUser() caller: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(caller, id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Delete user (Admin can only delete lower roles in his tenant)',
  })
  async delete(
    @CurrentUser() caller: CurrentUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.usersService.delete(caller, id);
  }
}
