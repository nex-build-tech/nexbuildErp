import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PublicTenantController } from './public-tenant.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [PublicTenantController],
})
export class PublicModule {}
