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
import { NotificationsGateway } from '../notifications/notifications.gateway';

@Injectable()
export class FeesService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
    private readonly receiptGenerationService: ReceiptGenerationService,
    private readonly notificationsGateway: NotificationsGateway,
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
        totalAmount: feeStructure.totalAmount - (dto.discountAmount ?? 0),
        dueDate: new Date(dto.dueDate),
        academicYear: feeStructure.academicYear,
        term: dto.term,
        status: 'pending',
      });

      const saved = await feeRecordRepo.save(feeRecord);

      // Notify student about new fee assignment
      this.notificationsGateway.sendToStudent(dto.studentId, 'notification', {
        title: 'New Fee Assigned',
        message: `A new fee of ₹${feeRecord.totalAmount} has been assigned. Due: ${new Date(dto.dueDate).toLocaleDateString('en-IN')}`,
        type: 'info',
      });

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

        // Try matching by classId (UUID) first
        let students = await studentRepo.find({
          where: { classId: dto.classId },
          select: ['id'],
        });

        // Fallback: classId might be stored as className string — resolve via classes table
        if (students.length === 0) {
          const classRows = await tenantDataSource.query(
            `SELECT "className" FROM "classes" WHERE id = $1 LIMIT 1`,
            [dto.classId],
          );
          if (classRows.length > 0) {
            const className = classRows[0].className;
            students = await studentRepo.find({
              where: { classId: className },
              select: ['id'],
            });
          }
        }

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

      // Notify each student about their new fee assignment
      for (const record of result) {
        this.notificationsGateway.sendToStudent(record.studentId, 'notification', {
          title: 'New Fee Assigned',
          message: `A new fee of ₹${record.totalAmount} has been assigned. Due: ${new Date(record.dueDate).toLocaleDateString('en-IN')}`,
          type: 'info',
        });
      }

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

      // Notify admin about new payment submission awaiting approval
      this.notificationsGateway.sendToAdmin(user.schoolId, 'notification', {
        title: 'Payment Submitted',
        message: `A student has submitted a payment of ₹${dto.amount} for approval.`,
        type: 'info',
        data: { paymentId: saved.id, studentId: feeRecord.studentId },
      });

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
      // Hard guard — extract real UUID from any format
      let safePaymentId = String(paymentId);
      // Handle JSON-stringified object like '{"id":"uuid","..."}'
      if (safePaymentId.startsWith('{')) {
        try {
          const parsed = JSON.parse(safePaymentId);
          safePaymentId = parsed.id ?? safePaymentId;
        } catch { /* not valid JSON, leave as-is */ }
      }
      if (!safePaymentId || safePaymentId === '[object Object]' || safePaymentId === 'undefined' || safePaymentId === 'null') {
        throw new BadRequestException('Invalid payment ID');
      }

      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const result = await tenantDataSource.transaction(
        async (em) => {
          const paymentRepo = em.getRepository(PaymentSubmission);
          const feeRecordRepo = em.getRepository(FeeRecord);
          const feeReceiptRepo = em.getRepository(FeeReceipt);
          const feeStructureRepo = em.getRepository(FeeStructure);
          const studentRepo = em.getRepository(Student);

          // Load payment
          const payment = await paymentRepo.findOne({ where: { id: safePaymentId } });
          if (!payment) throw new NotFoundException('Payment submission not found');
          if (payment.status !== 'pending') throw new ConflictException('Payment already processed');

          // Load fee record
          const feeRecord = await feeRecordRepo.findOne({ where: { id: payment.feeRecordId } });
          if (!feeRecord) throw new NotFoundException('Fee record not found');

          // Load fee structure separately (avoid nested relation issues in transactions)
          const feeStructure = await feeStructureRepo.findOne({ where: { id: feeRecord.feeStructureId } });
          if (!feeStructure) throw new NotFoundException('Fee structure not found');

          // Load student
          const student = await studentRepo.findOne({ where: { id: payment.studentId } });
          if (!student) throw new NotFoundException('Student not found');

          // Generate receipt number
          const receiptNumber = this.receiptGenerationService.generateReceiptNumber();

          // Update payment — cast to numbers to avoid string concatenation from Postgres decimals
          payment.status = 'approved';
          payment.approvedBy = user.id;
          payment.approvedAt = new Date();
          payment.receiptNumber = receiptNumber;
          if (dto.notes) payment.notes = dto.notes;
          await paymentRepo.save(payment);

          // Update fee record amounts — always parse as float
          const prevPaid = parseFloat(feeRecord.paidAmount as any) || 0;
          const payAmt = parseFloat(payment.amount as any) || 0;
          const lateFeeAmt = parseFloat(payment.lateFeeAmount as any) || 0;
          const totalAmt = parseFloat(feeRecord.totalAmount as any) || 0;
          const prevLateFee = parseFloat(feeRecord.lateFeeAmount as any) || 0;

          feeRecord.paidAmount = prevPaid + payAmt;
          feeRecord.lateFeeAmount = prevLateFee + lateFeeAmt;
          feeRecord.status = feeRecord.paidAmount >= totalAmt ? 'paid' : 'partially_paid';
          await feeRecordRepo.save(feeRecord);

          // Generate receipt HTML as the "URL" (base64 encoded for inline viewing)
          const receiptData = await this.receiptGenerationService.prepareReceiptData(
            payment,
            feeRecord,
            feeStructure,
            { name: student.name, className: student.classId, rollNumber: student.rollNo },
            { name: 'RSK Global School', address: '', phone: '', email: '' },
            user.email,
          );
          const receiptHtml = this.receiptGenerationService.generateReceiptHTML(receiptData);
          const receiptUrl = `data:text/html;base64,${Buffer.from(receiptHtml).toString('base64')}`;

          // Update payment with receipt URL
          payment.receiptUrl = receiptUrl;
          await paymentRepo.save(payment);

          // Create receipt record
          const receipt = feeReceiptRepo.create({
            receiptNumber,
            paymentSubmissionId: payment.id,
            studentId: payment.studentId,
            schoolId: payment.schoolId,
            receiptData: {
              studentName: student.name,
              className: student.classId,
              feeType: feeStructure.name,
              amount: payAmt,
              lateFee: lateFeeAmt,
              totalPaid: payAmt + lateFeeAmt,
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
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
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
      console.log(`[Fees] getMyFees → tenant: ${user.email}, studentId: ${studentId}, dbUrl present: ${!!user.dbUrl}`);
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
      console.error(`[Fees] getMyFees FAILED → tenant: ${user.email}`, error?.message ?? error);
      throw new InternalServerErrorException('Failed to get fees');
    }
  }

  async getPaymentHistory(user: CurrentUserPayload, studentId: string) {
    try {
      console.log(`[Fees] getPaymentHistory → tenant: ${user.email}, studentId: ${studentId}, dbUrl present: ${!!user.dbUrl}`);
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const paymentSubmissionRepo = tenantDataSource.getRepository(PaymentSubmission);
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);

      const submissions = await paymentSubmissionRepo.find({
        where: { studentId },
        order: { createdAt: 'DESC' },
      });

      // Enrich with fee record + fee structure
      const feeRecordIds = [...new Set(submissions.map((s) => s.feeRecordId))];
      const feeRecords = feeRecordIds.length > 0
        ? await feeRecordRepo.find({
            where: feeRecordIds.map((id) => ({ id })),
            relations: ['feeStructure'],
          })
        : [];
      const feeRecordMap = new Map(feeRecords.map((r) => [r.id, r]));

      const enriched = submissions.map((s) => ({
        ...s,
        submittedAt: s.createdAt,
        feeRecord: feeRecordMap.get(s.feeRecordId),
      }));

      return { success: true, submissions: enriched };
    } catch (error) {
      console.error(`[Fees] getPaymentHistory FAILED → tenant: ${user.email}, studentId: ${studentId}`, error?.message ?? error);
      throw new InternalServerErrorException('Failed to get payment history');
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
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);
      const feeStructureRepo = tenantDataSource.getRepository(FeeStructure);
      const studentRepo = tenantDataSource.getRepository(Student);

      // Use QueryBuilder with explicit selects to avoid TypeORM proxy id corruption
      const rawPayments = await paymentSubmissionRepo
        .createQueryBuilder('ps')
        .select([
          'ps.id',
          'ps.feeRecordId',
          'ps.studentId',
          'ps.schoolId',
          'ps.amount',
          'ps.lateFeeAmount',
          'ps.paymentProofUrl',
          'ps.status',
          'ps.rejectionReason',
          'ps.approvedBy',
          'ps.approvedAt',
          'ps.receiptUrl',
          'ps.receiptNumber',
          'ps.notes',
          'ps.createdAt',
          'ps.updatedAt',
        ])
        .where('ps.schoolId = :schoolId', { schoolId: user.schoolId })
        .andWhere('ps.status = :status', { status: 'pending' })
        .orderBy('ps.createdAt', 'DESC')
        .getMany();

      if (rawPayments.length === 0) {
        return { success: true, payments: [] };
      }

      // Batch fetch related data separately
      const feeRecordIds = [...new Set(rawPayments.map((p) => p.feeRecordId))];
      const feeRecords = feeRecordIds.length > 0
        ? await feeRecordRepo.find({ where: feeRecordIds.map((id) => ({ id })) })
        : [];
      const feeRecordMap = new Map(feeRecords.map((r) => [r.id, r]));

      const feeStructureIds = [...new Set(feeRecords.map((r) => r.feeStructureId).filter(Boolean))];
      const feeStructures = feeStructureIds.length > 0
        ? await feeStructureRepo.find({ where: feeStructureIds.map((id) => ({ id })) })
        : [];
      const feeStructureMap = new Map(feeStructures.map((s) => [s.id, s]));

      const studentIds = [...new Set(rawPayments.map((p) => p.studentId))];
      const students = studentIds.length > 0 ? await studentRepo.findByIds(studentIds) : [];
      const studentMap = new Map(students.map((s) => [s.id, s]));

      const enriched = rawPayments.map((p) => {
        const feeRecord = feeRecordMap.get(p.feeRecordId);
        const feeStructure = feeRecord ? feeStructureMap.get(feeRecord.feeStructureId) : undefined;
        const student = studentMap.get(p.studentId);
        return {
          id: String(p.id),
          feeRecordId: String(p.feeRecordId),
          studentId: String(p.studentId),
          schoolId: String(p.schoolId),
          amount: p.amount,
          lateFeeAmount: p.lateFeeAmount,
          paymentProofUrl: p.paymentProofUrl,
          status: p.status,
          rejectionReason: p.rejectionReason,
          approvedBy: p.approvedBy,
          approvedAt: p.approvedAt,
          receiptUrl: p.receiptUrl,
          receiptNumber: p.receiptNumber,
          notes: p.notes,
          createdAt: p.createdAt,
          updatedAt: p.updatedAt,
          submittedAt: p.createdAt,
          feeRecord: feeRecord
            ? {
                id: String(feeRecord.id),
                studentId: String(feeRecord.studentId),
                feeStructureId: String(feeRecord.feeStructureId),
                totalAmount: feeRecord.totalAmount,
                paidAmount: feeRecord.paidAmount,
                dueDate: feeRecord.dueDate,
                status: feeRecord.status,
                academicYear: feeRecord.academicYear,
                term: feeRecord.term,
                feeStructure: feeStructure
                  ? {
                      id: String(feeStructure.id),
                      name: feeStructure.name,
                      feeTypes: feeStructure.feeTypes,
                      totalAmount: feeStructure.totalAmount,
                    }
                  : undefined,
                student: student
                  ? { id: String(student.id), name: student.name, class: student.classId, rollNo: student.rollNo }
                  : undefined,
              }
            : undefined,
        };
      });

      return {
        success: true,
        payments: enriched,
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
      const studentRepo = tenantDataSource.getRepository(Student);

      const where: any = { schoolId: user.schoolId };
      if (filters.status) where.status = filters.status;

      const feeRecords = await feeRecordRepo.find({
        where,
        relations: ['feeStructure'],
        order: { createdAt: 'DESC' },
      });

      // Batch fetch students and attach to records
      const uniqueStudentIds = [...new Set(feeRecords.map((r) => r.studentId))];
      const students = uniqueStudentIds.length > 0
        ? await studentRepo.findByIds(uniqueStudentIds)
        : [];
      const studentMap = new Map(students.map((s) => [s.id, s]));

      const enrichedRecords = feeRecords.map((r) => {
        const student = studentMap.get(r.studentId);
        return {
          ...r,
          student: student
            ? { id: student.id, name: student.name, class: student.classId, rollNo: student.rollNo }
            : undefined,
        };
      });

      return { success: true, feeRecords: enrichedRecords };
    } catch (error) {
      console.error('Get Fee Records Error:', error);
      throw new InternalServerErrorException('Failed to get fee records');
    }
  }

  // ==========================================
  // STUDENT PAYMENT HISTORY (ADMIN VIEW)
  // ==========================================

  async getStudentPaymentSummary(user: CurrentUserPayload, studentId: string) {
    try {
      const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);
      const paymentSubmissionRepo = tenantDataSource.getRepository(PaymentSubmission);
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);
      const studentRepo = tenantDataSource.getRepository(Student);

      const student = await studentRepo.findOne({ where: { id: studentId } });
      if (!student) throw new NotFoundException('Student not found');

      const feeRecords = await feeRecordRepo.find({
        where: { studentId, schoolId: user.schoolId },
        relations: ['feeStructure'],
        order: { dueDate: 'DESC' },
      });

      const payments = await paymentSubmissionRepo.find({
        where: { studentId, schoolId: user.schoolId, status: 'approved' },
        order: { createdAt: 'ASC' },
      });

      // Group payments by month
      const monthlyMap = new Map<string, number>();
      for (const p of payments) {
        const key = new Date(p.createdAt).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
        monthlyMap.set(key, (monthlyMap.get(key) ?? 0) + (parseFloat(p.amount as any) || 0));
      }
      const monthlyPayments = Array.from(monthlyMap.entries()).map(([month, amount]) => ({ month, amount }));

      const totalPaid = payments.reduce((s, p) => s + (parseFloat(p.amount as any) || 0), 0);
      const totalDue = feeRecords.reduce((s, r) => s + (parseFloat(r.totalAmount as any) || 0), 0);

      return {
        success: true,
        student: { id: student.id, name: student.name, class: student.classId, rollNo: student.rollNo },
        summary: { totalDue, totalPaid, totalPending: Math.max(0, totalDue - totalPaid) },
        feeRecords: feeRecords.map((r) => ({
          id: r.id,
          feeStructure: r.feeStructure?.name ?? r.feeStructureId,
          term: r.term,
          totalAmount: parseFloat(r.totalAmount as any) || 0,
          paidAmount: parseFloat(r.paidAmount as any) || 0,
          dueDate: r.dueDate,
          status: r.status,
        })),
        monthlyPayments,
        payments: payments.map((p) => ({
          id: p.id,
          amount: parseFloat(p.amount as any) || 0,
          lateFee: parseFloat(p.lateFeeAmount as any) || 0,
          receiptNumber: p.receiptNumber,
          date: p.createdAt,
          notes: p.notes,
        })),
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error('Get Student Payment Summary Error:', error);
      throw new InternalServerErrorException('Failed to get student payment summary');
    }
  }

  // ==========================================
  // FEE RECORD MANAGEMENT (EDIT / DELETE)
  // ==========================================

  async updateFeeRecord(
    user: CurrentUserPayload,
    id: string,
    dto: { dueDate?: string; feeStructureId?: string; term?: string },
  ) {
    try {
      const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);
      const feeStructureRepo = tenantDataSource.getRepository(FeeStructure);

      const record = await feeRecordRepo.findOne({ where: { id, schoolId: user.schoolId } });
      if (!record) throw new NotFoundException('Fee record not found');
      if (record.status === 'paid') throw new BadRequestException('Cannot edit a paid fee record');

      if (dto.dueDate) record.dueDate = new Date(dto.dueDate);
      if (dto.term !== undefined) record.term = (dto.term || '') as string;
      if (dto.feeStructureId && dto.feeStructureId !== record.feeStructureId) {
        const structure = await feeStructureRepo.findOne({ where: { id: dto.feeStructureId } });
        if (!structure) throw new NotFoundException('Fee structure not found');
        record.feeStructureId = dto.feeStructureId;
        record.totalAmount = structure.totalAmount;
        record.academicYear = structure.academicYear;
      }

      const saved = await feeRecordRepo.save(record);
      return { success: true, message: 'Fee record updated', feeRecord: saved };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      console.error('Update Fee Record Error:', error);
      throw new InternalServerErrorException('Failed to update fee record');
    }
  }

  async deleteFeeRecord(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);
      const feeRecordRepo = tenantDataSource.getRepository(FeeRecord);
      const paymentSubmissionRepo = tenantDataSource.getRepository(PaymentSubmission);

      const record = await feeRecordRepo.findOne({ where: { id, schoolId: user.schoolId } });
      if (!record) throw new NotFoundException('Fee record not found');
      if (record.status === 'paid') throw new BadRequestException('Cannot delete a paid fee record');

      // Block delete if any approved payment exists
      const approvedPayment = await paymentSubmissionRepo.findOne({
        where: { feeRecordId: id, status: 'approved' },
      });
      if (approvedPayment) throw new BadRequestException('Cannot delete a fee record with approved payments');

      await feeRecordRepo.remove(record);
      return { success: true, message: 'Fee record deleted' };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      console.error('Delete Fee Record Error:', error);
      throw new InternalServerErrorException('Failed to delete fee record');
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
      const paymentSubmissionRepo = tenantDataSource.getRepository(PaymentSubmission);
      const studentRepo = tenantDataSource.getRepository(Student);

      // Fetch all fee records for this school
      let records = await feeRecordRepo.find({
        where: { schoolId: user.schoolId },
        relations: ['feeStructure'],
      });

      // Fetch all approved payments for this school
      let approvedPaymentsAll = await paymentSubmissionRepo.find({
        where: { schoolId: user.schoolId, status: 'approved' },
      });

      // Apply date range filter to approved payments
      if (filters.startDate || filters.endDate) {
        approvedPaymentsAll = approvedPaymentsAll.filter((p) => {
          const d = new Date(p.createdAt).toISOString().split('T')[0];
          if (filters.startDate && d < filters.startDate) return false;
          if (filters.endDate && d > filters.endDate) return false;
          return true;
        });
      }

      // Batch fetch all students
      const uniqueStudentIds = [...new Set(records.map((r) => r.studentId))];
      const students = uniqueStudentIds.length > 0
        ? await studentRepo.findByIds(uniqueStudentIds)
        : [];
      const studentMap = new Map(students.map((s) => [s.id, s]));

      // Apply classId filter — filter records to only those belonging to students in the class
      if (filters.classId) {
        const classRows = await tenantDataSource.query(
          `SELECT "className" FROM "classes" WHERE id = $1 LIMIT 1`,
          [filters.classId],
        );
        const className = classRows.length > 0 ? classRows[0].className : null;
        records = records.filter((r) => {
          const student = studentMap.get(r.studentId);
          if (!student) return false;
          return student.classId === filters.classId || student.classId === className;
        });
      }

      // Build approved amount map per feeRecordId (only for filtered payments)
      const approvedByRecord = new Map<string, number>();
      for (const p of approvedPaymentsAll) {
        const prev = approvedByRecord.get(p.feeRecordId) ?? 0;
        approvedByRecord.set(p.feeRecordId, prev + (parseFloat(p.amount as any) || 0));
      }

      // totalCollected: sum of approved payments for records in scope
      const recordIds = new Set(records.map((r) => r.id));
      const totalCollected = approvedPaymentsAll
        .filter((p) => recordIds.has(p.feeRecordId))
        .reduce((sum, p) => sum + (parseFloat(p.amount as any) || 0), 0);

      const totalPending = records
        .filter((r) => r.status !== 'paid')
        .reduce((sum, r) => {
          const collected = approvedByRecord.get(r.id) ?? 0;
          return sum + Math.max(0, (parseFloat(r.totalAmount as any) || 0) - collected);
        }, 0);
      const totalOverdue = records
        .filter((r) => r.status === 'overdue' || (r.status !== 'paid' && new Date() > r.dueDate))
        .reduce((sum, r) => {
          const collected = approvedByRecord.get(r.id) ?? 0;
          return sum + Math.max(0, (parseFloat(r.totalAmount as any) || 0) - collected);
        }, 0);
      const totalAmount = records.reduce((sum, r) => sum + (parseFloat(r.totalAmount as any) || 0), 0);
      const collectionPercentage = totalAmount > 0 ? Math.round((totalCollected / totalAmount) * 100) : 0;

      // classWiseBreakdown: group by classId
      const classMap = new Map<string, { totalAmount: number; collectedAmount: number }>();
      for (const record of records) {
        const student = studentMap.get(record.studentId);
        const classKey = student ? `${student.classId}${student.section ? '-' + student.section : ''}` : 'Unknown';
        const existing = classMap.get(classKey) ?? { totalAmount: 0, collectedAmount: 0 };
        existing.totalAmount += parseFloat(record.totalAmount as any) || 0;
        existing.collectedAmount += approvedByRecord.get(record.id) ?? 0;
        classMap.set(classKey, existing);
      }
      const classWiseBreakdown = Array.from(classMap.entries())
        .map(([className, data]) => ({
          className,
          totalAmount: data.totalAmount,
          collectedAmount: data.collectedAmount,
          pendingAmount: data.totalAmount - data.collectedAmount,
          collectionPercentage: data.totalAmount > 0
            ? Math.round((data.collectedAmount / data.totalAmount) * 100)
            : 0,
        }))
        .sort((a, b) => b.collectionPercentage - a.collectionPercentage);

      // defaulters: overdue/pending/partially_paid with dueDate < now
      const now = new Date();
      const defaulterRecords = records.filter(
        (r) =>
          ['pending', 'partially_paid', 'overdue'].includes(r.status) &&
          r.dueDate &&
          new Date(r.dueDate) < now,
      );
      const defaulters = defaulterRecords.map((r) => {
        const student = studentMap.get(r.studentId);
        const dueDate = new Date(r.dueDate);
        const daysPastDue = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        const totalAmt = parseFloat(r.totalAmount as any) || 0;
        const paidAmt = parseFloat(r.paidAmount as any) || 0;
        const due = Math.max(0, totalAmt - paidAmt);
        return {
          studentId: r.studentId,
          studentName: student?.name ?? 'Unknown',
          class: student ? `${student.classId}${student.section ? '-' + student.section : ''}` : 'Unknown',
          totalDue: due,
          overdueAmount: due,
          daysPastDue,
        };
      });

      // paymentTrend: approved payments grouped by date
      const trendMap = new Map<string, number>();
      for (const p of approvedPaymentsAll) {
        const dateStr = new Date(p.createdAt).toISOString().split('T')[0];
        if (filters.startDate && dateStr < filters.startDate) continue;
        if (filters.endDate && dateStr > filters.endDate) continue;
        trendMap.set(dateStr, (trendMap.get(dateStr) ?? 0) + (parseFloat(p.amount as any) || 0));
      }
      const paymentTrend = Array.from(trendMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, amount]) => ({ date, amount }));

      return {
        success: true,
        report: {
          totalCollected,
          totalPending,
          totalOverdue,
          collectionPercentage,
          totalRecords: records.length,
          classWiseBreakdown,
          defaulters,
          paymentTrend,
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
      const r = reportData.report;

      if (format === 'csv') {
        const rows: string[] = [
          'Fee Collection Report',
          `Generated On,${new Date().toLocaleDateString('en-IN')}`,
          '',
          'Summary',
          'Metric,Value',
          `Total Collected,₹${r.totalCollected.toLocaleString()}`,
          `Total Pending,₹${r.totalPending.toLocaleString()}`,
          `Total Overdue,₹${r.totalOverdue.toLocaleString()}`,
          `Collection Rate,${r.collectionPercentage}%`,
          '',
          'Class-wise Breakdown',
          'Class,Total Amount,Collected,Pending,Collection %',
          ...r.classWiseBreakdown.map(c =>
            `${c.className},₹${c.totalAmount.toLocaleString()},₹${c.collectedAmount.toLocaleString()},₹${c.pendingAmount.toLocaleString()},${c.collectionPercentage}%`
          ),
          '',
          'Defaulters',
          'Student Name,Class,Total Due,Overdue Amount,Days Past Due',
          ...r.defaulters.map(d =>
            `${d.studentName},${d.class},₹${d.totalDue.toLocaleString()},₹${d.overdueAmount.toLocaleString()},${d.daysPastDue}`
          ),
        ];
        return { data: rows.join('\n'), format };
      }

      // PDF — generate HTML and return as Buffer
      const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <style>
    body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
    h1 { font-size: 22px; margin-bottom: 4px; }
    .sub { color: #666; font-size: 13px; margin-bottom: 24px; }
    h2 { font-size: 16px; margin: 20px 0 8px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
    .summary { display: flex; gap: 16px; flex-wrap: wrap; margin-bottom: 16px; }
    .card { border: 1px solid #ddd; border-radius: 8px; padding: 12px 20px; min-width: 140px; }
    .card .label { font-size: 11px; color: #888; }
    .card .value { font-size: 18px; font-weight: bold; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { background: #f5f5f5; text-align: left; padding: 8px 12px; font-weight: 600; }
    td { padding: 8px 12px; border-bottom: 1px solid #eee; }
    .green { color: #16a34a; }
    .red { color: #dc2626; }
    .bar-wrap { background: #eee; border-radius: 4px; height: 6px; width: 100px; display: inline-block; vertical-align: middle; }
    .bar { background: #2563eb; height: 6px; border-radius: 4px; }
  </style>
</head>
<body>
  <h1>Fee Collection Report</h1>
  <div class="sub">Generated on ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>

  <h2>Summary</h2>
  <div class="summary">
    <div class="card"><div class="label">Total Collected</div><div class="value green">₹${r.totalCollected.toLocaleString()}</div></div>
    <div class="card"><div class="label">Total Pending</div><div class="value red">₹${r.totalPending.toLocaleString()}</div></div>
    <div class="card"><div class="label">Total Overdue</div><div class="value red">₹${r.totalOverdue.toLocaleString()}</div></div>
    <div class="card"><div class="label">Collection Rate</div><div class="value">${r.collectionPercentage}%</div></div>
  </div>

  <h2>Class-wise Breakdown</h2>
  <table>
    <thead><tr><th>Class</th><th>Total</th><th>Collected</th><th>Pending</th><th>Rate</th><th>Progress</th></tr></thead>
    <tbody>
      ${r.classWiseBreakdown.map(c => `
        <tr>
          <td>${c.className}</td>
          <td>₹${c.totalAmount.toLocaleString()}</td>
          <td class="green">₹${c.collectedAmount.toLocaleString()}</td>
          <td class="red">₹${c.pendingAmount.toLocaleString()}</td>
          <td>${c.collectionPercentage}%</td>
          <td><span class="bar-wrap"><span class="bar" style="width:${c.collectionPercentage}px"></span></span></td>
        </tr>`).join('')}
    </tbody>
  </table>

  ${r.defaulters.length > 0 ? `
  <h2>Defaulters (${r.defaulters.length})</h2>
  <table>
    <thead><tr><th>Student</th><th>Class</th><th>Total Due</th><th>Overdue</th><th>Days Past Due</th></tr></thead>
    <tbody>
      ${r.defaulters.map(d => `
        <tr>
          <td>${d.studentName}</td>
          <td>${d.class}</td>
          <td class="red">₹${d.totalDue.toLocaleString()}</td>
          <td class="red">₹${d.overdueAmount.toLocaleString()}</td>
          <td>${d.daysPastDue} days</td>
        </tr>`).join('')}
    </tbody>
  </table>` : ''}
</body>
</html>`;

      return { data: Buffer.from(html, 'utf8'), format };
    } catch (error) {
      console.error('Export Fee Report Error:', error);
      throw new InternalServerErrorException('Failed to export fee report');
    }
  }
}
