import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { EncryptionTransformer } from '../../../core/database/encryption.transformer';
import { Feature } from './feature.entity';

@Entity('schools')
export class School {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  schoolCode: string;

  @Column()
  schoolName: string;

  @Column()
  principalName: string;

  @Column({ unique: true })
  email: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  address: string;

  @Column({ default: 'active' }) // UI me jo status toggle hai
  status: string;

  @ManyToMany(() => Feature)
  @JoinTable({ name: 'school_features' }) // Ye ek nayi table banayega linking ke liye
  features: Feature[];

  // YAHAN MAGIC HOGA: Ye column DB me encrypted format me save hoga
  @Column({
    type: 'varchar',
    select: false,
    transformer: new EncryptionTransformer(),
  })
  dbUrl: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
