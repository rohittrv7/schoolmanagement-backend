import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('library_fines')
@Index(['studentId'])
@Index(['status'])
export class Fine {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  studentId: string;

  @Column()
  schoolId: string;

  @Column({ nullable: true })
  bookIssueId: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amount: number;

  @Column()
  reason: string; // late_return, damage, lost_book

  @Column({ default: 'pending' })
  status: string; // pending, paid, waived

  @Column({ nullable: true })
  paidAt: Date;

  @Column({ nullable: true })
  waivedBy: string; // User ID

  @Column({ nullable: true, type: 'text' })
  waiverReason: string;

  @Column({ nullable: true, type: 'text' })
  notes: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
