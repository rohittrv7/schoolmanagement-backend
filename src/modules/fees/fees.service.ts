import {
  Injectable,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { FeeStructure } from './entities/fee-structure.entity';
import { FeeRecord } from './entities/fee-record.entity';
import { PaymentSubmission } from './entities/payment-submission.entity';
import { FeeReceipt } from './entities/fee-receipt.entity';
import { CreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { AssignFeeDto, BulkAssignFeeDto } from './dto/assign-fee.dto';
import { SubmitPaymentDto, ApprovePaymentDto, RejectPaymentDto } from './dto/submit-payment.dto';
import { IsNull } from 'typeorm';
import { ReceiptGenerationService } from './services/receipt-generation.service';
import { Student } from '../students/entities/student.entity';

@Injectable()
export class FeesService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
    private readonly receiptGenerationService: ReceiptGenerationService,
  ) { }

  // ==========================================
  // FEE STRUCTURE MANAGEMENT
  // ==========================================

  async createFeeStructure(
    user: CurrentUserPayload,
    dto: CreateFeeStructureDto,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeStructureRepo = tenantDataSource.getRepository(FeeStructure);

      // Calculate total amount
      const totalAmount = dto.feeTypes.reduce(
        (sum, feeType) => sum + feeType.amount,
        0,
      );

      const feeStructure = feeStructureRepo.create({
        ...dto,
        schoolId: user.schoolId,
        totalAmount,
      });

      const saved = await feeStructureRepo.save(feeStructure);

      return {
        success: true,
        message: 'Fee structure created successfully',
        feeStructure: saved,
      };
    } catch (error) {
      console.error('Create Fee Structure Error:', error);
      throw new InternalServerErrorException(
        'Failed to create fee structure',
      );
    }
  }

  async getFeeStructures(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeStructureRepo = tenantDataSource.getRepository(FeeStructure);

      const structures = await feeStructureRepo.find({
        where: { schoolId: user.schoolId, isActive: true },
        order: { createdAt: 'DESC' },
      });

      return {
        success: true,
        feeStructures: structures,
      };
    } catch (error) {
      console.error('Get Fee Structures Error:', error);
      throw new InternalServerErrorException('Failed to get fee structures');
    }
  }

  async getFeeStructure(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeStructureRepo = tenantDataSource.getRepository(FeeStructure);

      const structure = await feeStructureRepo.findOne({
        where: { id, schoolId: user.schoolId },
      });
      if (!structure) throw new NotFoundException('Fee structure not found');

      return { success: true, feeStructure: structure };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error('Get Fee Structure Error:', error);
      throw new InternalServerErrorException('Failed to get fee structure');
    }
  }

  async updateFeeStructure(
    user: CurrentUserPayload,
    id: string,
    dto: Partial<CreateFeeStructureDto>,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeStructureRepo = tenantDataSource.getRepository(FeeStructure);

      const structure = await feeStructureRepo.findOne({
        where: { id, schoolId: user.schoolId },
      });
      if (!structure) throw new NotFoundException('Fee structure not found');

      if (dto.feeTypes) {
        const totalAmount = dto.feeTypes.reduce((sum, ft) => sum + ft.amount, 0);
        Object.assign(structure, dto, { totalAmount });
      } else {
        Object.assign(structure, dto);
      }

      const saved = await feeStructureRepo.save(structure);
      return { success: true, message: 'Fee structure updated', feeStructure: saved };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error('Update Fee Structure Error:', error);
      throw new InternalServerErrorException('Failed to update fee structure');
    }
  }

  async deleteFeeStructure(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeStructureRepo = tenantDataSource.getRepository(FeeStructure);

      const structure = await feeStructureRepo.findOne({
        where: { id, schoolId: user.schoolId },
      });
      if (!structure) throw new NotFoundException('Fee structure not found');

      structure.isActive = false;
      await feeStructureRepo.save(structure);

      return { success: true, message: 'Fee structure deleted' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error('Delete Fee Structure Error:', error);
      throw new InternalServerErrorException('Failed to delete fee structure');
    }
  }

  // ==========================================
  // FEE ASSIGNMENT
  // ==========================================

  async assignFee(user: CurrentUserPayload, dto: AssignFeeDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);
      const feeStructureRepo = tenantDataSource.getRepository(FeeStructure);

      // Get fee structure
      const feeStructure = await feeStructureRepo.findOne({
        where: { id: dto.feeStructureId },
      });
      if (!feeStructure) {
        throw new NotFoundException('Fee structure not found');
      }

      // Check for duplicate assignment
      const existing = await feeRecordRepo.findOne({
        where: {
          studentId: dto.studentId,
          feeStructureId: dto.feeStructureId,
          // Use IsNull() if dto.term is falsy/null
          term: dto.term ? dto.term : IsNull(),
        },
      });
      if (existing) {
        throw new ConflictException('Fee already assigned to this student');
      }

      // Create fee record
      const feeRecord = feeRecordRepo.create({
        studentId: dto.studentId,
        schoolId: user.schoolId,
        feeStructureId: dto.feeStructureId,
        totalAmount: feeStructure.totalAmount,
        dueDate: new Date(dto.dueDate),
        academicYear: feeStructure.academicYear,
        term: dto.term,
        status: 'pending',
      });

      const saved = await feeRecordRepo.save(feeRecord);

      return {
        success: true,
        message: 'Fee assigned successfully',
        feeRecord: saved,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error('Assign Fee Error:', error);
      throw new InternalServerErrorException('Failed to assign fee');
    }
  }

  async bulkAssignFee(user: CurrentUserPayload, dto: BulkAssignFeeDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      // Resolve studentIds from classId if provided
      let studentIds = dto.studentIds ?? [];
      if (dto.classId && studentIds.length === 0) {
        const studentRepo = tenantDataSource.getRepository(Student);
        const students = await studentRepo.find({
          where: { classId: dto.classId },
          select: ['id'],
        });
        studentIds = students.map((s) => s.id);
      }

      if (studentIds.length === 0) {
        throw new BadRequestException('No students found for the given class or studentIds');
      }

      // Use transaction for atomicity
      const result = await tenantDataSource.transaction(
        async (transactionalEntityManager) => {
          const feeRecordRepo =
            transactionalEntityManager.getRepository(FeeRecord);
          const feeStructureRepo =
            transactionalEntityManager.getRepository(FeeStructure);

          // Get fee structure
          const feeStructure = await feeStructureRepo.findOne({
            where: { id: dto.feeStructureId },
          });
          if (!feeStructure) {
            throw new NotFoundException('Fee structure not found');
          }

          const feeRecords = [];
          for (const studentId of studentIds) {
            // Check for duplicate
            const existing = await feeRecordRepo.findOne({
              where: {
                studentId,
                feeStructureId: dto.feeStructureId,
                term: dto.term ? dto.term : IsNull(),
              },
            });
            if (!existing) {
              const feeRecord = feeRecordRepo.create({
                studentId,
                schoolId: user.schoolId,
                feeStructureId: dto.feeStructureId,
                totalAmount: feeStructure.totalAmount,
                dueDate: new Date(dto.dueDate),
                academicYear: feeStructure.academicYear,
                term: dto.term,
                status: 'pending',
              });
              feeRecords.push(feeRecord);
            }
          }

          const saved = await feeRecordRepo.save(feeRecords);
          return saved;
        },
      );

      return {
        success: true,
        message: `Fee assigned to ${result.length} students`,
        count: result.length,
      };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) {
        throw error;
      }
      console.error('Bulk Assign Fee Error:', error);
      throw new InternalServerErrorException('Failed to bulk assign fee');
    }
  }

  // ==========================================
  // PAYMENT SUBMISSION
  // ==========================================

  async submitPayment(
    user: CurrentUserPayload,
    dto: SubmitPaymentDto,
    paymentProofUrl: string,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const paymentSubmissionRepo =
        tenantDataSource.getRepository(PaymentSubmission);
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);

      // Get fee record
      const feeRecord = await feeRecordRepo.findOne({
        where: { id: dto.feeRecordId },
      });
      if (!feeRecord) {
        throw new NotFoundException('Fee record not found');
      }

      // Check if already paid
      if (feeRecord.status === 'paid') {
        throw new ConflictException('Fee already paid');
      }

      // Calculate late fee if overdue
      let lateFeeAmount = 0;
      const today = new Date();
      if (today > feeRecord.dueDate) {
        const daysLate = Math.floor(
          (today.getTime() - feeRecord.dueDate.getTime()) /
          (1000 * 60 * 60 * 24),
        );
        lateFeeAmount = daysLate * 5; // ₹5 per day
      }

      // Create payment submission
      const paymentSubmission = paymentSubmissionRepo.create({
        feeRecordId: dto.feeRecordId,
        studentId: feeRecord.studentId,
        schoolId: user.schoolId,
        amount: dto.amount,
        lateFeeAmount,
        paymentProofUrl,
        notes: dto.notes,
        status: 'pending',
      });

      const saved = await paymentSubmissionRepo.save(paymentSubmission);

      return {
        success: true,
        message: 'Payment submitted successfully',
        paymentSubmission: saved,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error('Submit Payment Error:', error);
      throw new InternalServerErrorException('Failed to submit payment');
    }
  }

  // ==========================================
  // PAYMENT APPROVAL
  // ==========================================

  async approvePayment(
    user: CurrentUserPayload,
    paymentId: string,
    dto: ApprovePaymentDto,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const result = await tenantDataSource.transaction(
        async (transactionalEntityManager) => {
          const paymentSubmissionRepo =
            transactionalEntityManager.getRepository(PaymentSubmission);
          const feeRecordRepo =
            transactionalEntityManager.getRepository(FeeRecord);
          const feeReceiptRepo =
            transactionalEntityManager.getRepository(FeeReceipt);
          const feeStructureRepo =
            transactionalEntityManager.getRepository(FeeStructure);

          // Get payment submission with relations
          const payment = await paymentSubmissionRepo.findOne({
            where: { id: paymentId },
            relations: ['feeRecord', 'feeRecord.feeStructure'],
          });
          if (!payment) {
            throw new NotFoundException('Payment submission not found');
          }

          if (payment.status !== 'pending') {
            throw new ConflictException('Payment already processed');
          }

          // Get fee record and fee structure
          const feeRecord = await feeRecordRepo.findOne({
            where: { id: payment.feeRecordId },
            relations: ['feeStructure'],
          });
          if (!feeRecord) {
            throw new NotFoundException('Fee record not found');
          }

          const feeStructure = feeRecord.feeStructure;
          if (!feeStructure) {
            throw new NotFoundException('Fee structure not found');
          }

          // Generate unique receipt number
          const receiptNumber = this.receiptGenerationService.generateReceiptNumber();

          // Update payment submission
          payment.status = 'approved';
          payment.approvedBy = user.id;
          payment.approvedAt = new Date();
          payment.receiptNumber = receiptNumber;
          if (dto.notes) {
            payment.notes = dto.notes;
          }

          await paymentSubmissionRepo.save(payment);

          // Update fee record
          feeRecord.paidAmount += payment.amount;
          feeRecord.lateFeeAmount += payment.lateFeeAmount;
          if (feeRecord.paidAmount >= feeRecord.totalAmount) {
            feeRecord.status = 'paid';
          } else {
            feeRecord.status = 'partially_paid';
          }
          await feeRecordRepo.save(feeRecord);

          // Prepare receipt data
          // TODO: Fetch actual student and school data from database
          const studentData = {
            name: 'Student Name', // TODO: Get from student entity
            className: 'Class', // TODO: Get from student entity
            rollNumber: 'Roll No', // TODO: Get from student entity
          };

          const schoolData = {
            name: 'School Name', // TODO: Get from school entity
            address: 'School Address',
            phone: 'School Phone',
            email: 'School Email',
          };

          const receiptData = await this.receiptGenerationService.prepareReceiptData(
            payment,
            feeRecord,
            feeStructure,
            studentData,
            schoolData,
            'Admin', // TODO: Fetch actual approver name from user entity
          );

          // Generate receipt PDF
          const receiptUrl = await this.receiptGenerationService.generateReceipt(receiptData);

          // Update payment submission with receipt URL
          payment.receiptUrl = receiptUrl;
          await paymentSubmissionRepo.save(payment);

          // Create receipt record
          const receipt = feeReceiptRepo.create({
            receiptNumber,
            paymentSubmissionId: payment.id,
            studentId: payment.studentId,
            schoolId: payment.schoolId,
            receiptData: {
              studentName: studentData.name,
              className: studentData.className,
              feeType: feeStructure.name,
              amount: payment.amount,
              lateFee: payment.lateFeeAmount,
              totalPaid: payment.amount + payment.lateFeeAmount,
              paymentDate: payment.createdAt,
              receiptDate: new Date(),
            },
            receiptUrl,
          });
          await feeReceiptRepo.save(receipt);

          return { payment, receipt };
        },
      );

      return {
        success: true,
        message: 'Payment approved successfully',
        payment: result.payment,
        receipt: result.receipt,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error('Approve Payment Error:', error);
      throw new InternalServerErrorException('Failed to approve payment');
    }
  }

  async rejectPayment(
    user: CurrentUserPayload,
    paymentId: string,
    dto: RejectPaymentDto,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const paymentSubmissionRepo =
        tenantDataSource.getRepository(PaymentSubmission);

      const payment = await paymentSubmissionRepo.findOne({
        where: { id: paymentId },
      });
      if (!payment) {
        throw new NotFoundException('Payment submission not found');
      }

      if (payment.status !== 'pending') {
        throw new ConflictException('Payment already processed');
      }

      payment.status = 'rejected';
      payment.rejectionReason = dto.rejectionReason;
      await paymentSubmissionRepo.save(payment);

      return {
        success: true,
        message: 'Payment rejected',
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error('Reject Payment Error:', error);
      throw new InternalServerErrorException('Failed to reject payment');
    }
  }

  // ==========================================
  // STUDENT FEE QUERIES
  // ==========================================

  async getMyFees(user: CurrentUserPayload, studentId: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);

      const feeRecords = await feeRecordRepo.find({
        where: { studentId },
        relations: ['feeStructure'],
        order: { dueDate: 'DESC' },
      });

      return {
        success: true,
        feeRecords,
      };
    } catch (error) {
      console.error('Get My Fees Error:', error);
      throw new InternalServerErrorException('Failed to get fees');
    }
  }

  async getPendingPayments(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const paymentSubmissionRepo =
        tenantDataSource.getRepository(PaymentSubmission);

      const payments = await paymentSubmissionRepo.find({
        where: { schoolId: user.schoolId, status: 'pending' },
        relations: ['feeRecord'],
        order: { createdAt: 'DESC' },
      });

      return {
        success: true,
        payments,
      };
    } catch (error) {
      console.error('Get Pending Payments Error:', error);
      throw new InternalServerErrorException('Failed to get pending payments');
    }
  }

  // ==========================================
  // FEE RECORDS (ADMIN)
  // ==========================================

  async getFeeRecords(
    user: CurrentUserPayload,
    filters: { status?: string; classId?: string },
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);

      const where: any = { schoolId: user.schoolId };
      if (filters.status) where.status = filters.status;

      const feeRecords = await feeRecordRepo.find({
        where,
        relations: ['feeStructure'],
        order: { createdAt: 'DESC' },
      });

      return { success: true, feeRecords };
    } catch (error) {
      console.error('Get Fee Records Error:', error);
      throw new InternalServerErrorException('Failed to get fee records');
    }
  }

  // ==========================================
  // REPORTS
  // ==========================================

  async getFeeReport(
    user: CurrentUserPayload,
    filters: { startDate?: string; endDate?: string; classId?: string },
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);

      const records = await feeRecordRepo.find({
        where: { schoolId: user.schoolId },
        relations: ['feeStructure'],
      });

      const totalCollected = records.reduce((sum, r) => sum + (r.paidAmount || 0), 0);
      const totalPending = records
        .filter((r) => r.status !== 'paid')
        .reduce((sum, r) => sum + (r.totalAmount - (r.paidAmount || 0)), 0);
      const totalOverdue = records
        .filter((r) => r.status === 'overdue' || (r.status !== 'paid' && new Date() > r.dueDate))
        .reduce((sum, r) => sum + (r.totalAmount - (r.paidAmount || 0)), 0);
      const totalAmount = records.reduce((sum, r) => sum + r.totalAmount, 0);
      const collectionPercentage = totalAmount > 0 ? Math.round((totalCollected / totalAmount) * 100) : 0;

      return {
        success: true,
        report: {
          totalCollected,
          totalPending,
          totalOverdue,
          collectionPercentage,
          totalRecords: records.length,
        },
      };
    } catch (error) {
      console.error('Get Fee Report Error:', error);
      throw new InternalServerErrorException('Failed to get fee report');
    }
  }

  async exportFeeReport(
    user: CurrentUserPayload,
    format: 'pdf' | 'csv',
    filters: { startDate?: string; endDate?: string; classId?: string },
  ) {
    try {
      const reportData = await this.getFeeReport(user, filters);
      if (format === 'csv') {
        const csv = [
          'Metric,Value',
          `Total Collected,${reportData.report.totalCollected}`,
          `Total Pending,${reportData.report.totalPending}`,
          `Total Overdue,${reportData.report.totalOverdue}`,
          `Collection Percentage,${reportData.report.collectionPercentage}%`,
        ].join('\n');
        return { success: true, data: csv, format };
      }
      return { success: true, data: reportData.report, format };
    } catch (error) {
      console.error('Export Fee Report Error:', error);
      throw new InternalServerErrorException('Failed to export fee report');
    }
  }
}
