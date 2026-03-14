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
import { Parent } from './parent.entity';
import { Student } from '../../students/entities/student.entity';

@Entity('parent_students')
@Unique(['parentId', 'studentId'])
@Index(['parentId'])
@Index(['studentId'])
export class ParentStudent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  parentId: string;

  @Column({ type: 'uuid' })
  studentId: string;

  @ManyToOne(() => Parent, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parentId' })
  parent: Parent;

  @ManyToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student: Student;

  @CreateDateColumn({ type: 'timestamptz' })
  linkedAt: Date;
}
