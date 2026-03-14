import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Book } from './book.entity';

@Entity('book_issues')
@Index(['bookId'])
@Index(['studentId'])
@Index(['status'])
@Index(['dueDate'])
export class BookIssue {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  bookId: string;

  @ManyToOne(() => Book)
  @JoinColumn({ name: 'bookId' })
  book: Book;

  @Column()
  studentId: string;

  @Column()
  schoolId: string;

  @Column({ type: 'date' })
  issueDate: Date;

  @Column({ type: 'date' })
  dueDate: Date;

  @Column({ nullable: true, type: 'date' })
  returnDate: Date;

  @Column({ default: 'active' })
  status: string; // active, returned, overdue

  @Column({ nullable: true })
  issuedBy: string; // Staff ID

  @Column({ nullable: true, type: 'text' })
  notes: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
