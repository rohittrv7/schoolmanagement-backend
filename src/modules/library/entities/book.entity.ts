import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('books')
@Index(['isbn'], { unique: true })
@Index(['title'])
@Index(['author'])
@Index(['category'])
export class Book {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  isbn: string;

  @Column()
  title: string;

  @Column()
  author: string;

  @Column({ nullable: true })
  publisher: string;

  @Column({ nullable: true })
  category: string;

  @Column({ type: 'int', default: 0 })
  totalQuantity: number;

  @Column({ type: 'int', default: 0 })
  availableQuantity: number;

  @Column({ nullable: true, type: 'text' })
  description: string;

  @Column({ nullable: true })
  coverImageUrl: string;

  @Column({ nullable: true, type: 'date' })
  publishedDate: Date;

  @Column({ default: 'active' })
  status: string; // active, archived

  @Column()
  schoolId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
