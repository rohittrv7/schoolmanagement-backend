import { Injectable } from '@nestjs/common';

@Injectable()
export class FeeCalculationService {
  /**
   * Calculate total fee amount with discounts and installments
   */
  calculateTotal(
    feeTypes: Array<{ amount: number; mandatory: boolean }>,
    discount?: { type: 'percentage' | 'fixed'; value: number },
  ): number {
    // Sum all mandatory fee types
    const totalAmount = feeTypes
      .filter((ft) => ft.mandatory)
      .reduce((sum, ft) => sum + ft.amount, 0);

    // Apply discount if provided
    if (discount) {
      if (discount.type === 'percentage') {
        return totalAmount - (totalAmount * discount.value) / 100;
      } else {
        return totalAmount - discount.value;
      }
    }

    return totalAmount;
  }

  /**
   * Calculate late fee based on days overdue
   */
  calculateLateFee(
    dueDate: Date,
    submissionDate: Date,
    lateFeeConfig?: { type: 'percentage' | 'fixed'; value: number },
  ): number {
    const now = submissionDate || new Date();
    const due = new Date(dueDate);

    // If not overdue, no late fee
    if (now <= due) {
      return 0;
    }

    // Calculate days overdue
    const daysOverdue = Math.ceil(
      (now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24),
    );

    if (!lateFeeConfig) {
      // Default: 5 per day
      return daysOverdue * 5;
    }

    if (lateFeeConfig.type === 'fixed') {
      return lateFeeConfig.value * daysOverdue;
    } else {
      // Percentage-based late fee (per day)
      return (lateFeeConfig.value / 100) * daysOverdue;
    }
  }

  /**
   * Generate installment schedule
   */
  generateInstallmentSchedule(
    totalAmount: number,
    installmentCount: number,
    startDate: Date,
  ): Array<{ installmentNumber: number; dueDate: Date; amount: number }> {
    const installmentAmount = Math.ceil(totalAmount / installmentCount);
    const schedule = [];

    for (let i = 0; i < installmentCount; i++) {
      const dueDate = new Date(startDate);
      dueDate.setMonth(dueDate.getMonth() + i);

      schedule.push({
        installmentNumber: i + 1,
        dueDate,
        amount:
          i === installmentCount - 1
            ? totalAmount - installmentAmount * i // Last installment adjusts for rounding
            : installmentAmount,
      });
    }

    return schedule;
  }

  /**
   * Calculate remaining balance
   */
  calculateRemainingBalance(
    totalAmount: number,
    paidAmount: number,
    discountAmount: number = 0,
  ): number {
    return totalAmount - paidAmount - discountAmount;
  }

  /**
   * Check if fee is overdue
   */
  isOverdue(dueDate: Date): boolean {
    return new Date() > new Date(dueDate);
  }

  /**
   * Calculate payment status
   */
  calculatePaymentStatus(
    totalAmount: number,
    paidAmount: number,
    dueDate: Date,
  ): 'pending' | 'partial' | 'paid' | 'overdue' {
    if (paidAmount === 0) {
      return this.isOverdue(dueDate) ? 'overdue' : 'pending';
    } else if (paidAmount >= totalAmount) {
      return 'paid';
    } else {
      return 'partial';
    }
  }
}
