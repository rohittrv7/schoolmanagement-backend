import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';
import * as bcrypt from 'bcrypt';

@Entity('students')
export class Student {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  rollNo: string;

  @Column()
  classId: string;

  @Column({ nullable: true })
  section: string;

  @Column({ nullable: true })
  parentPhone: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column({ nullable: true, type: 'date' })
  dateOfBirth: Date;

  @Column({ nullable: true })
  gender: string;

  @Column({ nullable: true, type: 'text' })
  address: string;

  @Column({ default: 'active' })
  status: string;

  // Multi-account support (WhatsApp-style)
  @Column({ type: 'jsonb', nullable: true, default: () => "'[]'" })
  linkedAccounts: {
    studentId: string;
    name: string;
    className: string;
    section: string;
    rollNo: string;
    addedAt: Date;
  }[];

  @Column({ default: true })
  allowAccountLinking: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @BeforeInsert()
  @BeforeUpdate()
  async hashPassword() {
    if (this.password && !this.password.startsWith('$2b$')) {
      this.password = await bcrypt.hash(this.password, 10);
    }
  }

  async validatePassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.password);
  }
}
