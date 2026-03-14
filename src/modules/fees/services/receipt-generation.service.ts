import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PaymentSubmission } from '../entities/payment-submission.entity';
import { FeeRecord } from '../entities/fee-record.entity';
import { FeeStructure } from '../entities/fee-structure.entity';

export interface ReceiptData {
  receiptNumber: string;
  studentId: string;
  studentName: string;
  className: string;
  rollNumber?: string;
  feeBreakdown: Array<{
    type: string;
    amount: number;
  }>;
  totalAmount: number;
  lateFee: number;
  totalPaid: number;
  paymentDate: Date;
  approvedBy: string;
  approvedByName?: string;
  schoolDetails: {
    name: string;
    address?: string;
    phone?: string;
    email?: string;
    logo?: string;
  };
}

@Injectable()
export class ReceiptGenerationService {
  /**
   * Generate a unique receipt number
   * Format: RCP-YYYYMMDD-HHMMSS-XXXXX
   * Where XXXXX is a random 5-character alphanumeric string
   */
  generateReceiptNumber(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    
    // Generate random 5-character alphanumeric string
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let randomStr = '';
    for (let i = 0; i < 5; i++) {
      randomStr += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    
    return `RCP-${year}${month}${day}-${hours}${minutes}${seconds}-${randomStr}`;
  }

  /**
   * Generate receipt data structure from payment submission
   * This prepares all the data needed for PDF generation
   */
  async prepareReceiptData(
    payment: PaymentSubmission,
    feeRecord: FeeRecord,
    feeStructure: FeeStructure,
    studentData: any,
    schoolData: any,
    approverName?: string,
  ): Promise<ReceiptData> {
    try {
      // Extract fee breakdown from fee structure
      const feeBreakdown = feeStructure.feeTypes.map((feeType) => ({
        type: feeType.name,
        amount: feeType.amount,
      }));

      // Calculate total paid including late fee
      const totalPaid = Number(payment.amount) + Number(payment.lateFeeAmount);

      const receiptData: ReceiptData = {
        receiptNumber: payment.receiptNumber,
        studentId: payment.studentId,
        studentName: studentData?.name || 'N/A',
        className: studentData?.className || 'N/A',
        rollNumber: studentData?.rollNumber,
        feeBreakdown,
        totalAmount: Number(payment.amount),
        lateFee: Number(payment.lateFeeAmount),
        totalPaid,
        paymentDate: payment.approvedAt || new Date(),
        approvedBy: payment.approvedBy,
        approvedByName: approverName || 'Admin',
        schoolDetails: {
          name: schoolData?.name || 'School Name',
          address: schoolData?.address,
          phone: schoolData?.phone,
          email: schoolData?.email,
          logo: schoolData?.logo,
        },
      };

      return receiptData;
    } catch (error) {
      console.error('Error preparing receipt data:', error);
      throw new InternalServerErrorException('Failed to prepare receipt data');
    }
  }

  /**
   * Generate receipt PDF
   * This is a placeholder that returns a mock PDF URL
   * In production, this should use a PDF generation library like pdfkit or puppeteer
   */
  async generateReceipt(receiptData: ReceiptData): Promise<string> {
    try {
      // TODO: Implement actual PDF generation using pdfkit or puppeteer
      // For now, return a mock URL that includes the receipt data as a reference
      
      // In production, this would:
      // 1. Create a PDF document with proper formatting
      // 2. Include school logo and header
      // 3. Add receipt details in a structured layout
      // 4. Include fee breakdown table
      // 5. Add footer with terms and conditions
      // 6. Upload to cloud storage (S3/Cloudinary)
      // 7. Return the cloud storage URL
      
      const mockPdfUrl = `receipts/${receiptData.receiptNumber}.pdf`;
      
      console.log('Receipt generated (mock):', {
        receiptNumber: receiptData.receiptNumber,
        studentName: receiptData.studentName,
        totalPaid: receiptData.totalPaid,
        url: mockPdfUrl,
      });
      
      return mockPdfUrl;
    } catch (error) {
      console.error('Error generating receipt PDF:', error);
      throw new InternalServerErrorException('Failed to generate receipt PDF');
    }
  }

  /**
   * Generate receipt HTML for preview or email
   * This can be used to show receipt preview before PDF generation
   */
  generateReceiptHTML(receiptData: ReceiptData): string {
    const feeBreakdownRows = receiptData.feeBreakdown
      .map(
        (item) => `
        <tr>
          <td style="padding: 8px; border-bottom: 1px solid #ddd;">${item.type}</td>
          <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">₹${item.amount.toFixed(2)}</td>
        </tr>
      `,
      )
      .join('');

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <title>Fee Receipt - ${receiptData.receiptNumber}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .receipt-container { max-width: 800px; margin: 0 auto; border: 2px solid #333; padding: 20px; }
          .header { text-align: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
          .school-name { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
          .receipt-title { font-size: 20px; font-weight: bold; margin-top: 10px; }
          .receipt-number { font-size: 14px; color: #666; }
          .section { margin: 20px 0; }
          .section-title { font-weight: bold; margin-bottom: 10px; border-bottom: 1px solid #ddd; padding-bottom: 5px; }
          .info-row { display: flex; justify-content: space-between; margin: 5px 0; }
          .info-label { font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin: 10px 0; }
          th { background-color: #f0f0f0; padding: 10px; text-align: left; border-bottom: 2px solid #333; }
          td { padding: 8px; border-bottom: 1px solid #ddd; }
          .total-row { font-weight: bold; font-size: 16px; background-color: #f9f9f9; }
          .footer { margin-top: 30px; text-align: center; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="receipt-container">
          <div class="header">
            <div class="school-name">${receiptData.schoolDetails.name}</div>
            ${receiptData.schoolDetails.address ? `<div>${receiptData.schoolDetails.address}</div>` : ''}
            ${receiptData.schoolDetails.phone ? `<div>Phone: ${receiptData.schoolDetails.phone}</div>` : ''}
            ${receiptData.schoolDetails.email ? `<div>Email: ${receiptData.schoolDetails.email}</div>` : ''}
            <div class="receipt-title">FEE RECEIPT</div>
            <div class="receipt-number">Receipt No: ${receiptData.receiptNumber}</div>
          </div>

          <div class="section">
            <div class="section-title">Student Details</div>
            <div class="info-row">
              <span class="info-label">Student Name:</span>
              <span>${receiptData.studentName}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Class:</span>
              <span>${receiptData.className}</span>
            </div>
            ${receiptData.rollNumber ? `
            <div class="info-row">
              <span class="info-label">Roll Number:</span>
              <span>${receiptData.rollNumber}</span>
            </div>
            ` : ''}
            <div class="info-row">
              <span class="info-label">Student ID:</span>
              <span>${receiptData.studentId}</span>
            </div>
          </div>

          <div class="section">
            <div class="section-title">Payment Details</div>
            <table>
              <thead>
                <tr>
                  <th>Fee Type</th>
                  <th style="text-align: right;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${feeBreakdownRows}
                ${receiptData.lateFee > 0 ? `
                <tr>
                  <td style="padding: 8px; border-bottom: 1px solid #ddd;">Late Fee</td>
                  <td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">₹${receiptData.lateFee.toFixed(2)}</td>
                </tr>
                ` : ''}
                <tr class="total-row">
                  <td style="padding: 10px;">Total Paid</td>
                  <td style="padding: 10px; text-align: right;">₹${receiptData.totalPaid.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="section">
            <div class="info-row">
              <span class="info-label">Payment Date:</span>
              <span>${new Date(receiptData.paymentDate).toLocaleDateString('en-IN')}</span>
            </div>
            <div class="info-row">
              <span class="info-label">Approved By:</span>
              <span>${receiptData.approvedByName}</span>
            </div>
          </div>

          <div class="footer">
            <p>This is a computer-generated receipt and does not require a signature.</p>
            <p>For any queries, please contact the school office.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}
