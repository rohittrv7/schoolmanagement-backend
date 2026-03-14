import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('features')
export class Feature {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string; // e.g., 'Transport Management'

  @Column({ unique: true })
  code: string; // e.g., 'TRANSPORT' (Backend checks ke liye)
}
