import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('staffs')
export class Staff {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  // Login ke liye password chahiye hoga (Admin set karega)
  @Column()
  password: string;

  @Column({ nullable: true })
  phone: string;

  @Column()
  role: string;

  @Column('simple-array', { nullable: true, default: [] })
  assignedFeatures: string[];

  @Column({ default: 'active' }) // 'active', 'inactive'
  status: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
