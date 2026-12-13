import { Global, Module } from '@nestjs/common';
import { ClamavService } from './clamav.service';
import { StorageService } from './storage.service';

@Global()
@Module({
  providers: [StorageService, ClamavService],
  exports: [StorageService, ClamavService],
})
export class StorageModule {}
