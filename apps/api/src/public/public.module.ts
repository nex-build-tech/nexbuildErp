import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { PublicTenantController } from './public-tenant.controller';
import { PublicDemoController } from './public-demo.controller';

@Module({
  imports: [DatabaseModule],
  controllers: [PublicTenantController, PublicDemoController],
})
export class PublicModule {}
