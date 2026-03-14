import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('student_attendances')
export class Attendance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  studentId: string;

  @Column()
  classId: string; // e.g., 'Class 10'

  @Column()
  section: string; // e.g., 'A'

  @Column({ type: 'date' })
  date: string; // 'YYYY-MM-DD' format

  @Column({ length: 1 })
  status: string; // 'P' (Present), 'A' (Absent), 'L' (Leave)

  @Column()
  markedBy: string; // Teacher ID jisne mark kiya

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
