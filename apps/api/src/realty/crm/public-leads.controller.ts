import {
  Controller,
  Post,
  Body,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CrmService, CreateLeadDto } from './crm.service';
import { CurrentTenant } from '../../auth/decorators/auth.decorators';
import { TenantContext } from '../../common/middleware/tenant.middleware';
import { RequireModuleGuard } from '../../common/guards/require-module.guard';
import { RequireModule } from '../../common/decorators/require-module.decorator';

@ApiTags('realty-public')
@UseGuards(RequireModuleGuard)
@RequireModule('REALTY_SALES')
@Controller('realty/public')
export class PublicLeadsController {
  constructor(private readonly crmService: CrmService) {}

  @Post('leads')
  @ApiOperation({ summary: 'Public webhook for Meta Ads, 99acres, Housing.com, and website forms' })
  async ingestPublicLead(
    @Body() dto: CreateLeadDto,
    @CurrentTenant() tenant: TenantContext | undefined,
  ) {
    if (!tenant?.id) {
      throw new BadRequestException('Workspace subdomain or tenant context is required.');
    }
    return this.crmService.createLead(tenant.id, null, dto);
  }
}
