import { Global, Module } from '@nestjs/common';
import { TenantConnectionService } from './tenant-connection.service';

@Global() // Ab ye poore project me kahin bhi use ho sakti hai bina import kiye
@Module({
  providers: [TenantConnectionService],
  exports: [TenantConnectionService],
})
export class DatabaseModule {}
