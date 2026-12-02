import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { TrushiftController } from './trushift.controller';
import { TrushiftService } from './trushift.service';
import { TrushiftAdminService } from './trushift-admin.service';

@Module({
  imports: [NotificationsModule],
  controllers: [TrushiftController],
  providers: [TrushiftService, TrushiftAdminService],
  exports: [TrushiftService, TrushiftAdminService],
})
export class TrushiftModule {}
