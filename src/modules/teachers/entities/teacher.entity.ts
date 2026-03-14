import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('teachers')
export class Teacher {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  password: string;

  @Column({ nullable: true })
  phone: string;

  @Column('simple-array', { nullable: true, default: [] })
  subjects: string[];

  @Column('simple-array', { nullable: true, default: [] })
  classes: string[];

  // 👇 NAYA: Sections field add kiya
  @Column('simple-array', { nullable: true, default: [] })
  sections: string[];

  @Column({ default: 'active' }) // 'active', 'inactive'
  status: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
