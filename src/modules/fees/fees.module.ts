import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FeesController } from './fees.controller';
import { FeesService } from './fees.service';
import { FeeStructure } from './entities/fee-structure.entity';
import { FeeRecord } from './entities/fee-record.entity';
import { PaymentSubmission } from './entities/payment-submission.entity';
import { FeeReceipt } from './entities/fee-receipt.entity';
import { CommonModule } from '../../common/common.module';
import { ReceiptGenerationService } from './services/receipt-generation.service';
import { FeeCalculationService } from './services/fee-calculation.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FeeStructure,
      FeeRecord,
      PaymentSubmission,
      FeeReceipt,
    ]),
    CommonModule,
  ],
  controllers: [FeesController],
  providers: [FeesService, ReceiptGenerationService, FeeCalculationService],
  exports: [FeesService],
})
export class FeesModule {}
