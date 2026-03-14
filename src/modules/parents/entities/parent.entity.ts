import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  BeforeInsert,
  BeforeUpdate,
  OneToMany,
} from 'typeorm';
import * as bcrypt from 'bcrypt';
import { ParentStudent } from './parent-student.entity';
import { EncryptionTransformer } from '../../../core/database/encryption.transformer';

@Entity('parents')
export class Parent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true, transformer: new EncryptionTransformer() })
  @Index()
  email: string;

  @Column({ transformer: new EncryptionTransformer() })
  @Index()
  phone: string;

  @Column()
  password: string;

  @Column({ default: 'active' })
  status: string;

  @OneToMany(() => ParentStudent, (ps) => ps.parent)
  parentStudents: ParentStudent[];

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
