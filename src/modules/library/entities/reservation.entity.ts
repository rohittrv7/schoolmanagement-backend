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

@Entity('book_reservations')
@Index(['bookId'])
@Index(['studentId'])
@Index(['status'])
export class Reservation {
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

  @Column({ type: 'int', default: 1 })
  queuePosition: number;

  @Column({ default: 'active' })
  status: string; // active, fulfilled, cancelled, expired

  @Column({ nullable: true, type: 'timestamptz' })
  notifiedAt: Date;

  @Column({ nullable: true, type: 'timestamptz' })
  expiresAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
