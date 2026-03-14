import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { FeeRecord } from './fee-record.entity';

@Entity('payment_submissions')
export class PaymentSubmission {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  feeRecordId: string;

  @ManyToOne(() => FeeRecord)
  @JoinColumn({ name: 'feeRecordId' })
  feeRecord: FeeRecord;

  @Column()
  studentId: string;

  @Column()
  schoolId: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  lateFeeAmount: number;

  @Column()
  paymentProofUrl: string; // Encrypted URL

  @Column({ default: 'pending' })
  status: string; // pending, approved, rejected

  @Column({ nullable: true, type: 'text' })
  rejectionReason: string;

  @Column({ nullable: true })
  approvedBy: string; // User ID of approver

  @Column({ nullable: true, type: 'timestamptz' })
  approvedAt: Date;

  @Column({ nullable: true })
  receiptUrl: string;

  @Column({ nullable: true })
  receiptNumber: string;

  @Column({ nullable: true, type: 'text' })
  notes: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
