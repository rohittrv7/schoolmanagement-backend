import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export interface TeacherAssignment {
  class: string;
  sections: string[];
  subjects: string[];
}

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

  // New structured assignments: [{ class, sections[], subjects[] }]
  @Column('jsonb', { nullable: true, default: [] })
  assignments: TeacherAssignment[];

  // Legacy columns — kept to avoid data loss (synchronize:true won't drop them)
  @Column('simple-array', { nullable: true, default: [] })
  subjects: string[];

  @Column('simple-array', { nullable: true, default: [] })
  classes: string[];

  @Column('simple-array', { nullable: true, default: [] })
  sections: string[];

  @Column({ default: 'active' })
  status: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
