import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { Student } from './student.entity';

/**
 * StudentLink Entity
 * Allows one student to link/add other students to their account (like WhatsApp multi-account)
 * Primary student can view fees, attendance, etc. of linked students
 */
@Entity('student_links')
@Unique(['primaryStudentId', 'linkedStudentId'])
@Index(['primaryStudentId'])
@Index(['linkedStudentId'])
export class StudentLink {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  primaryStudentId: string; // Main student jo login kar raha hai

  @Column({ type: 'uuid' })
  linkedStudentId: string; // Linked student (sibling/family member)

  @Column({ default: 'pending' })
  status: 'pending' | 'active' | 'rejected'; // Link request status

  @Column({ type: 'text', nullable: true })
  relationship: string; // Brother, Sister, Cousin, etc.

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'primaryStudentId' })
  primaryStudent: Student;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'linkedStudentId' })
  linkedStudent: Student;

  @CreateDateColumn({ type: 'timestamptz' })
  linkedAt: Date;
}
