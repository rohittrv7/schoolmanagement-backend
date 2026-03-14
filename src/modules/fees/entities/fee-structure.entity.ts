import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export interface FeeType {
  name: string;
  amount: number;
  description?: string;
}

export interface LateFeeConfig {
  enabled: boolean;
  amount: number;
  type: 'fixed' | 'percentage';
  gracePeriodDays: number;
}

export interface DiscountConfig {
  name: string;
  type: 'fixed' | 'percentage';
  value: number;
  conditions?: string;
}

export interface InstallmentConfig {
  enabled: boolean;
  numberOfInstallments: number;
  installmentDates: Date[];
}

@Entity('fee_structures')
export class FeeStructure {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @Column()
  schoolId: string;

  @Column()
  academicYear: string;

  @Column({ type: 'jsonb' })
  feeTypes: FeeType[];

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  totalAmount: number;

  @Column({ type: 'jsonb', nullable: true })
  lateFee: LateFeeConfig;

  @Column({ type: 'jsonb', nullable: true })
  discounts: DiscountConfig[];

  @Column({ type: 'jsonb', nullable: true })
  installments: InstallmentConfig;

  @Column({ default: 'monthly' })
  frequency: string; // monthly, quarterly, annually, one-time

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
