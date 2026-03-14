import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('announcements')
export class Announcement {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column('text')
  message: string;

  @Column({ default: 'General' }) // e.g., 'General', 'Exam', 'Holiday'
  type: string;

  // ==========================================
  // Future-Proofing Fields
  // ==========================================
  @Column({ nullable: true })
  targetAudience: string; // e.g., 'All', 'Students', 'Teachers', 'Staff'

  @Column({ nullable: true, type: 'date' })
  eventDate: Date; // Agar koi specific event/holiday ki date ho

  @Column({ nullable: true })
  attachmentUrl: string; // Agar future me PDF/Image upload dena ho

  @Column({ default: 'active' }) // 'active', 'archived', 'deleted'
  status: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
