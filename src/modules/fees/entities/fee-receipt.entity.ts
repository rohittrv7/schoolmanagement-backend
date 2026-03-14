import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { PaymentSubmission } from './payment-submission.entity';

@Entity('fee_receipts')
export class FeeReceipt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  receiptNumber: string;

  @Column()
  paymentSubmissionId: string;

  @OneToOne(() => PaymentSubmission)
  @JoinColumn({ name: 'paymentSubmissionId' })
  paymentSubmission: PaymentSubmission;

  @Column()
  studentId: string;

  @Column()
  schoolId: string;

  @Column({ type: 'jsonb' })
  receiptData: {
    studentName: string;
    className: string;
    feeType: string;
    amount: number;
    lateFee: number;
    totalPaid: number;
    paymentDate: Date;
    receiptDate: Date;
  };

  @Column()
  receiptUrl: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
