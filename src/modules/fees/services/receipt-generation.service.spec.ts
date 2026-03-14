import { Test, TestingModule } from '@nestjs/testing';
import { ReceiptGenerationService } from './receipt-generation.service';
import { PaymentSubmission } from '../entities/payment-submission.entity';
import { FeeRecord } from '../entities/fee-record.entity';
import { FeeStructure } from '../entities/fee-structure.entity';

describe('ReceiptGenerationService', () => {
  let service: ReceiptGenerationService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ReceiptGenerationService],
    }).compile();

    service = module.get<ReceiptGenerationService>(ReceiptGenerationService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateReceiptNumber', () => {
    it('should generate a unique receipt number with correct format', () => {
      const receiptNumber = service.generateReceiptNumber();
      
      // Format: RCP-YYYYMMDD-HHMMSS-XXXXX
      expect(receiptNumber).toMatch(/^RCP-\d{8}-\d{6}-[A-Z0-9]{5}$/);
    });

    it('should generate different receipt numbers on consecutive calls', () => {
      const receiptNumber1 = service.generateReceiptNumber();
      const receiptNumber2 = service.generateReceiptNumber();
      
      expect(receiptNumber1).not.toBe(receiptNumber2);
    });

    it('should start with RCP- prefix', () => {
      const receiptNumber = service.generateReceiptNumber();
      expect(receiptNumber).toMatch(/^RCP-/);
    });
  });

  describe('prepareReceiptData', () => {
    it('should prepare receipt data with all required fields', async () => {
      const payment = {
        id: 'payment-1',
        receiptNumber: 'RCP-20240101-120000-ABCDE',
        studentId: 'student-1',
        amount: 1000,
        lateFeeAmount: 50,
        approvedBy: 'admin-1',
        approvedAt: new Date('2024-01-01'),
      } as PaymentSubmission;

      const feeRecord = {
        id: 'fee-record-1',
        totalAmount: 1000,
      } as FeeRecord;

      const feeStructure = {
        id: 'fee-structure-1',
        name: 'Tuition Fee',
        feeTypes: [
          { name: 'Tuition', amount: 800 },
          { name: 'Library', amount: 200 },
        ],
      } as FeeStructure;

      const studentData = {
        name: 'John Doe',
        className: 'Class 10',
        rollNumber: '101',
      };

      const schoolData = {
        name: 'Test School',
        address: '123 Test St',
        phone: '1234567890',
        email: 'test@school.com',
      };

      const receiptData = await service.prepareReceiptData(
        payment,
        feeRecord,
        feeStructure,
        studentData,
        schoolData,
        'Admin User',
      );

      expect(receiptData).toBeDefined();
      expect(receiptData.receiptNumber).toBe('RCP-20240101-120000-ABCDE');
      expect(receiptData.studentName).toBe('John Doe');
      expect(receiptData.className).toBe('Class 10');
      expect(receiptData.rollNumber).toBe('101');
      expect(receiptData.totalAmount).toBe(1000);
      expect(receiptData.lateFee).toBe(50);
      expect(receiptData.totalPaid).toBe(1050);
      expect(receiptData.feeBreakdown).toHaveLength(2);
      expect(receiptData.feeBreakdown[0]).toEqual({ type: 'Tuition', amount: 800 });
      expect(receiptData.feeBreakdown[1]).toEqual({ type: 'Library', amount: 200 });
      expect(receiptData.schoolDetails.name).toBe('Test School');
      expect(receiptData.approvedByName).toBe('Admin User');
    });

    it('should handle missing optional fields gracefully', async () => {
      const payment = {
        id: 'payment-1',
        receiptNumber: 'RCP-20240101-120000-ABCDE',
        studentId: 'student-1',
        amount: 1000,
        lateFeeAmount: 0,
        approvedBy: 'admin-1',
        approvedAt: new Date('2024-01-01'),
      } as PaymentSubmission;

      const feeRecord = {
        id: 'fee-record-1',
        totalAmount: 1000,
      } as FeeRecord;

      const feeStructure = {
        id: 'fee-structure-1',
        name: 'Tuition Fee',
        feeTypes: [{ name: 'Tuition', amount: 1000 }],
      } as FeeStructure;

      const studentData = null;
      const schoolData = null;

      const receiptData = await service.prepareReceiptData(
        payment,
        feeRecord,
        feeStructure,
        studentData,
        schoolData,
      );

      expect(receiptData).toBeDefined();
      expect(receiptData.studentName).toBe('N/A');
      expect(receiptData.className).toBe('N/A');
      expect(receiptData.schoolDetails.name).toBe('School Name');
      expect(receiptData.approvedByName).toBe('Admin');
    });

    it('should calculate total paid correctly including late fee', async () => {
      const payment = {
        id: 'payment-1',
        receiptNumber: 'RCP-20240101-120000-ABCDE',
        studentId: 'student-1',
        amount: 1000,
        lateFeeAmount: 150,
        approvedBy: 'admin-1',
        approvedAt: new Date('2024-01-01'),
      } as PaymentSubmission;

      const feeRecord = {
        id: 'fee-record-1',
        totalAmount: 1000,
      } as FeeRecord;

      const feeStructure = {
        id: 'fee-structure-1',
        name: 'Tuition Fee',
        feeTypes: [{ name: 'Tuition', amount: 1000 }],
      } as FeeStructure;

      const receiptData = await service.prepareReceiptData(
        payment,
        feeRecord,
        feeStructure,
        {},
        {},
      );

      expect(receiptData.totalPaid).toBe(1150);
      expect(receiptData.lateFee).toBe(150);
    });
  });

  describe('generateReceipt', () => {
    it('should generate a receipt URL', async () => {
      const receiptData = {
        receiptNumber: 'RCP-20240101-120000-ABCDE',
        studentId: 'student-1',
        studentName: 'John Doe',
        className: 'Class 10',
        feeBreakdown: [{ type: 'Tuition', amount: 1000 }],
        totalAmount: 1000,
        lateFee: 0,
        totalPaid: 1000,
        paymentDate: new Date(),
        approvedBy: 'admin-1',
        schoolDetails: {
          name: 'Test School',
        },
      };

      const receiptUrl = await service.generateReceipt(receiptData);

      expect(receiptUrl).toBeDefined();
      expect(receiptUrl).toContain('RCP-20240101-120000-ABCDE');
      expect(receiptUrl).toMatch(/receipts\/.*\.pdf/);
    });
  });

  describe('generateReceiptHTML', () => {
    it('should generate valid HTML receipt', () => {
      const receiptData = {
        receiptNumber: 'RCP-20240101-120000-ABCDE',
        studentId: 'student-1',
        studentName: 'John Doe',
        className: 'Class 10',
        rollNumber: '101',
        feeBreakdown: [
          { type: 'Tuition', amount: 800 },
          { type: 'Library', amount: 200 },
        ],
        totalAmount: 1000,
        lateFee: 50,
        totalPaid: 1050,
        paymentDate: new Date('2024-01-01'),
        approvedBy: 'admin-1',
        approvedByName: 'Admin User',
        schoolDetails: {
          name: 'Test School',
          address: '123 Test St',
          phone: '1234567890',
          email: 'test@school.com',
        },
      };

      const html = service.generateReceiptHTML(receiptData);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('RCP-20240101-120000-ABCDE');
      expect(html).toContain('John Doe');
      expect(html).toContain('Class 10');
      expect(html).toContain('Test School');
      expect(html).toContain('Tuition');
      expect(html).toContain('Library');
      expect(html).toContain('₹1050.00');
    });

    it('should include late fee in HTML when present', () => {
      const receiptData = {
        receiptNumber: 'RCP-20240101-120000-ABCDE',
        studentId: 'student-1',
        studentName: 'John Doe',
        className: 'Class 10',
        feeBreakdown: [{ type: 'Tuition', amount: 1000 }],
        totalAmount: 1000,
        lateFee: 100,
        totalPaid: 1100,
        paymentDate: new Date('2024-01-01'),
        approvedBy: 'admin-1',
        approvedByName: 'Admin User',
        schoolDetails: {
          name: 'Test School',
        },
      };

      const html = service.generateReceiptHTML(receiptData);

      expect(html).toContain('Late Fee');
      expect(html).toContain('₹100.00');
    });

    it('should not include late fee row when late fee is zero', () => {
      const receiptData = {
        receiptNumber: 'RCP-20240101-120000-ABCDE',
        studentId: 'student-1',
        studentName: 'John Doe',
        className: 'Class 10',
        feeBreakdown: [{ type: 'Tuition', amount: 1000 }],
        totalAmount: 1000,
        lateFee: 0,
        totalPaid: 1000,
        paymentDate: new Date('2024-01-01'),
        approvedBy: 'admin-1',
        approvedByName: 'Admin User',
        schoolDetails: {
          name: 'Test School',
        },
      };

      const html = service.generateReceiptHTML(receiptData);

      expect(html).not.toContain('Late Fee');
    });
  });
});
