import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { and, eq, inArray } from 'drizzle-orm';
import { REQUIRE_MODULE_KEY } from '../decorators/require-module.decorator';
import { DatabaseService } from '../../database/database.service';
import { tenantModules } from '../../database/schema';

const MODULE_ALIASES: Record<string, string[]> = {
  ATTENDANCE: ['ATTENDANCE', 'TRUSHIFT', 'HR_ATTENDANCE'],
};

@Injectable()
export class RequireModuleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly databaseService: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const moduleCode = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRE_MODULE_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No module restriction declared — allow through
    if (!moduleCode) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{
      user?: { tenantId?: number; roleCode?: string };
      tenant?: { id?: number };
    }>();

    // Never allow boss/admin role bypass of SaaS module entitlements; resolve tenant authoritatively
    const tenantId = request.user?.tenantId ?? request.tenant?.id;
    if (!tenantId) {
      throw new ForbiddenException('Tenant context is missing.');
    }

    const normalizedCode = moduleCode.trim().toUpperCase();
    const allowedCodes = MODULE_ALIASES[normalizedCode] || [normalizedCode];

    const rows = await this.databaseService.db
      .select()
      .from(tenantModules)
      .where(
        and(
          eq(tenantModules.tenantId, tenantId),
          allowedCodes.length === 1
            ? eq(tenantModules.moduleCode, allowedCodes[0]!)
            : inArray(tenantModules.moduleCode, allowedCodes),
        ),
      );

    // Fail-closed: module must be explicitly provisioned and enabled for this workspace
    const isEnabled = Array.isArray(rows) && rows.some((row) => Boolean(row.enabled));
    if (!isEnabled) {
      throw new ForbiddenException(
        `Module '${normalizedCode}' is not enabled for this tenant.`,
      );
    }

    return true;
  }
}
