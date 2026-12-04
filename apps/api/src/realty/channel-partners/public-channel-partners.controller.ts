import {
  Controller,
  Post,
  Body,
  Req,
  BadRequestException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ChannelPartnersService, RegisterCpDto } from './channel-partners.service';
import type { Request } from 'express';
import { CurrentTenant } from '../../auth/decorators/auth.decorators';
import { TenantContext } from '../../common/middleware/tenant.middleware';
import { RequireModuleGuard } from '../../common/guards/require-module.guard';
import { RequireModule } from '../../common/decorators/require-module.decorator';

@ApiTags('realty-public')
@UseGuards(RequireModuleGuard)
@RequireModule('REALTY_SALES')
@Controller('realty/public/channel-partners')
export class PublicChannelPartnersController {
  constructor(private readonly cpService: ChannelPartnersService) {}

  @Post('register')
  @ApiOperation({ summary: 'Public portal registration for external Channel Partners' })
  async registerChannelPartner(
    @Body() dto: RegisterCpDto,
    @CurrentTenant() tenant: TenantContext | undefined,
    @Req() req: Request,
  ) {
    if (!tenant?.id) {
      throw new BadRequestException('Workspace subdomain or tenant context is required.');
    }
    const ip = req.ip || req.socket.remoteAddress;
    return this.cpService.registerPublicCp(tenant.id, dto, ip);
  }
}
