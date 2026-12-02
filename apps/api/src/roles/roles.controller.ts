import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
  ParseIntPipe,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesService } from './roles.service';
import { CreateRoleDto, UpdateRoleDto } from './dto/role.dto';

interface AuthenticatedRequest {
  user: {
    tenantId: number;
    userId: number;
    email: string;
    roleCode?: string;
    roles?: string[];
  };
}

@ApiTags('roles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  /**
   * Verify caller is Super Admin, Tenant Admin, or Boss.
   * Returns whether caller has platform-wide Super Admin scope.
   */
  private resolveAdminScope(req: AuthenticatedRequest): { isSuperAdmin: boolean } {
    const roleCode = (req.user?.roleCode || '').toLowerCase();
    const roleList = (req.user?.roles || []).map((r) => r.toLowerCase());
    const isSuperAdmin = roleCode === 'super_admin' || roleList.includes('super_admin');
    const isAdmin =
      isSuperAdmin ||
      roleCode === 'admin' ||
      roleCode === 'boss' ||
      roleList.includes('admin') ||
      roleList.includes('boss');

    if (!isAdmin) {
      throw new ForbiddenException(
        'Access Denied: Only Administrators can manage roles and permissions.',
      );
    }
    return { isSuperAdmin };
  }

  @Get()
  @ApiOperation({ summary: 'List roles with user count and permission count' })
  async getRoles(@Req() req: AuthenticatedRequest) {
    const { isSuperAdmin } = this.resolveAdminScope(req);
    return this.rolesService.getRoles(req.user.tenantId, isSuperAdmin);
  }

  @Get('permissions')
  @ApiOperation({ summary: 'List all system permissions grouped by module' })
  async getAllPermissions(@Req() req: AuthenticatedRequest) {
    this.resolveAdminScope(req);
    return this.rolesService.getAllPermissions();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details of a role with assigned permission codes' })
  async getRoleById(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const { isSuperAdmin } = this.resolveAdminScope(req);
    return this.rolesService.getRoleById(req.user.tenantId, id, isSuperAdmin);
  }

  @Post()
  @ApiOperation({ summary: 'Create new custom operational role for tenant' })
  async createRole(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateRoleDto,
  ) {
    const { isSuperAdmin } = this.resolveAdminScope(req);
    return this.rolesService.createRole(req.user.tenantId, dto, isSuperAdmin);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update role details or assigned permissions' })
  async updateRole(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
  ) {
    const { isSuperAdmin } = this.resolveAdminScope(req);
    return this.rolesService.updateRole(req.user.tenantId, id, dto, isSuperAdmin);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete custom role' })
  async deleteRole(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const { isSuperAdmin } = this.resolveAdminScope(req);
    return this.rolesService.deleteRole(req.user.tenantId, id, isSuperAdmin);
  }
}
