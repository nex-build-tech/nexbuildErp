import { Global, Module } from '@nestjs/common';
import { DatabaseService } from './database.service';
import { RequireModuleGuard } from '../common/guards/require-module.guard';

@Global()
@Module({
  providers: [DatabaseService, RequireModuleGuard],
  exports: [DatabaseService, RequireModuleGuard],
})
export class DatabaseModule {}
