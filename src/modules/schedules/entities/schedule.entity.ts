import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('schedules')
export class Schedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  teacherId: string; // Kis teacher ka lecture hai

  @Column()
  classId: string; // e.g., "Class 10"

  @Column()
  section: string; // e.g., "A"

  @Column()
  subject: string; // e.g., "Mathematics"

  @Column()
  dayOfWeek: string; // e.g., "Monday", "Tuesday"

  @Column()
  startTime: string; // e.g., "08:00 AM"

  @Column()
  endTime: string; // e.g., "09:00 AM"

  @Column()
  roomNumber: string; // e.g., "Room 201"

  @Column({ default: 'active' }) // 'active', 'cancelled'
  status: string;

  @Column({ default: true })
  canMarkAttendance: boolean; // Admin controls whether teacher can mark attendance for this slot

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
