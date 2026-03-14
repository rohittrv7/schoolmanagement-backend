import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('marks')
@Index(['studentId', 'subject', 'examName'], { unique: true })
export class Mark {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  studentId: string;

  @Column()
  classId: string;

  @Column()
  section: string;

  @Column()
  subject: string;

  @Column()
  examName: string;

  @Column('decimal', { precision: 5, scale: 2 })
  marks: number;

  @Column({ default: 100 })
  totalMarks: number;

  @Column({ nullable: true })
  grade: string;

  @Column({ nullable: true })
  submittedBy: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
