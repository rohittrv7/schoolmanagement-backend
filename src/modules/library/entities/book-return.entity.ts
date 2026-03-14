import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { BookIssue } from './book-issue.entity';

@Entity('book_returns')
export class BookReturn {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  bookIssueId: string;

  @OneToOne(() => BookIssue)
  @JoinColumn({ name: 'bookIssueId' })
  bookIssue: BookIssue;

  @Column({ type: 'date' })
  returnDate: Date;

  @Column({ default: 'good' })
  condition: string; // good, damaged, lost

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  lateFine: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  damageFine: number;

  @Column({ nullable: true })
  returnedTo: string; // Staff ID

  @Column({ nullable: true, type: 'text' })
  notes: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
