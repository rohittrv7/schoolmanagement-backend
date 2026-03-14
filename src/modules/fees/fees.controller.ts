import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FeesService } from './fees.service';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { CreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { AssignFeeDto, BulkAssignFeeDto } from './dto/assign-fee.dto';
import {
  SubmitPaymentDto,
  ApprovePaymentDto,
  RejectPaymentDto,
} from './dto/submit-payment.dto';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';

@ApiTags('Fees')
@UseGuards(JwtAuthGuard)
@Controller('fees')
export class FeesController {
  constructor(private readonly feesService: FeesService) {}

  // ==========================================
  // FEE STRUCTURE ENDPOINTS
  // ==========================================

  @Post('structures')
  @ApiOperation({ summary: 'Create fee structure' })
  async createFeeStructure(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateFeeStructureDto,
  ) {
    return this.feesService.createFeeStructure(user, dto);
  }

  @Get('structures')
  @ApiOperation({ summary: 'Get all fee structures' })
  async getFeeStructures(@CurrentUser() user: CurrentUserPayload) {
    return this.feesService.getFeeStructures(user);
  }

  @Get('structures/:id')
  @ApiOperation({ summary: 'Get fee structure by id' })
  async getFeeStructure(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.feesService.getFeeStructure(user, id);
  }

  @Patch('structures/:id')
  @ApiOperation({ summary: 'Update fee structure' })
  async updateFeeStructure(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: Partial<CreateFeeStructureDto>,
  ) {
    return this.feesService.updateFeeStructure(user, id, dto);
  }

  @Delete('structures/:id')
  @ApiOperation({ summary: 'Delete (deactivate) fee structure' })
  async deleteFeeStructure(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
  ) {
    return this.feesService.deleteFeeStructure(user, id);
  }

  // ==========================================
  // FEE ASSIGNMENT ENDPOINTS
  // ==========================================

  @Post('assign')
  @ApiOperation({ summary: 'Assign fee to a student' })
  async assignFee(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: AssignFeeDto,
  ) {
    return this.feesService.assignFee(user, dto);
  }

  @Post('assign/bulk')
  @ApiOperation({ summary: 'Bulk assign fee to multiple students' })
  async bulkAssignFee(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: BulkAssignFeeDto,
  ) {
    return this.feesService.bulkAssignFee(user, dto);
  }

  // ==========================================
  // PAYMENT SUBMISSION ENDPOINTS
  // ==========================================

  @Post('payments/submit')
  @ApiOperation({ summary: 'Submit payment with proof' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        feeRecordId: { type: 'string' },
        amount: { type: 'number' },
        notes: { type: 'string' },
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async submitPayment(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: SubmitPaymentDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    // TODO: Upload file to cloud storage and get URL
    const paymentProofUrl = file ? `uploads/${file.filename}` : '';
    return this.feesService.submitPayment(user, dto, paymentProofUrl);
  }

  @Get('payments/my/:studentId')
  @ApiOperation({ summary: 'Get my fees' })
  async getMyFees(
    @CurrentUser() user: CurrentUserPayload,
    @Param('studentId') studentId: string,
  ) {
    return this.feesService.getMyFees(user, studentId);
  }

  @Get('records')
  @ApiOperation({ summary: 'Get all fee records (admin)' })
  async getFeeRecords(
    @CurrentUser() user: CurrentUserPayload,
    @Query('status') status?: string,
    @Query('classId') classId?: string,
  ) {
    return this.feesService.getFeeRecords(user, { status, classId });
  }

  // ==========================================
  // PAYMENT APPROVAL ENDPOINTS
  // ==========================================

  @Get('payments/pending')
  @ApiOperation({ summary: 'Get pending payments for approval' })
  async getPendingPayments(@CurrentUser() user: CurrentUserPayload) {
    return this.feesService.getPendingPayments(user);
  }

  @Patch('payments/:id/approve')
  @ApiOperation({ summary: 'Approve payment' })
  async approvePayment(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: ApprovePaymentDto,
  ) {
    return this.feesService.approvePayment(user, id, dto);
  }

  @Patch('payments/:id/reject')
  @ApiOperation({ summary: 'Reject payment' })
  async rejectPayment(
    @CurrentUser() user: CurrentUserPayload,
    @Param('id') id: string,
    @Body() dto: RejectPaymentDto,
  ) {
    return this.feesService.rejectPayment(user, id, dto);
  }

  // ==========================================
  // REPORTS ENDPOINTS
  // ==========================================

  @Get('reports/collection')
  @ApiOperation({ summary: 'Get fee collection report' })
  async getFeeReport(
    @CurrentUser() user: CurrentUserPayload,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('classId') classId?: string,
  ) {
    return this.feesService.getFeeReport(user, { startDate, endDate, classId });
  }

  @Get('reports/export/:format')
  @ApiOperation({ summary: 'Export fee report as PDF or CSV' })
  async exportFeeReport(
    @CurrentUser() user: CurrentUserPayload,
    @Param('format') format: 'pdf' | 'csv',
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('classId') classId?: string,
  ) {
    return this.feesService.exportFeeReport(user, format, { startDate, endDate, classId });
  }
}
