import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('classes')
export class SchoolClass {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column() // e.g., "Class 10" (Isko unique nahi rakha taaki update me issue na aaye, par service me check karenge)
  className: string;

  @Column('simple-array', { nullable: true, default: [] })
  sections: string[];

  @Column('simple-array', { nullable: true, default: [] })
  subjects: string[];

  // Future-proofing fields
  @Column({ nullable: true })
  roomNumber: string; // Future me add kar sakte hain ki ye class kis room me hai

  @Column({ default: 'active' }) // 'active', 'inactive'
  status: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
