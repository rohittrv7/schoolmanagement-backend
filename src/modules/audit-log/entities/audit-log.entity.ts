import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm';

export enum AuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  LOGIN_FAILED = 'LOGIN_FAILED',
  SWITCH_ACCOUNT = 'SWITCH_ACCOUNT',
  PASSWORD_CHANGE = 'PASSWORD_CHANGE',
  PASSWORD_RESET = 'PASSWORD_RESET',
  BULK_ACTION = 'BULK_ACTION',
  EXPORT = 'EXPORT',
  VIEW_SENSITIVE = 'VIEW_SENSITIVE',
}

@Entity('audit_logs')
@Index(['schoolId', 'createdAt'])
@Index(['actorId', 'createdAt'])
@Index(['entity', 'entityId'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Who did it
  @Column({ nullable: true })
  actorId: string;

  @Column({ nullable: true })
  actorEmail: string;

  @Column({ nullable: true })
  actorRole: string;

  // Which school
  @Column({ nullable: true })
  @Index()
  schoolId: string;

  // What action
  @Column({ type: 'varchar' })
  action: AuditAction | string;

  // On which entity/resource
  @Column({ nullable: true })
  entity: string; // e.g. 'Student', 'Fee', 'Attendance'

  @Column({ nullable: true })
  entityId: string; // UUID of the affected record

  // HTTP context
  @Column({ nullable: true })
  method: string; // GET, POST, PATCH, DELETE

  @Column({ nullable: true })
  route: string; // /api/students/:id

  @Column({ nullable: true })
  statusCode: number;

  @Column({ nullable: true })
  ip: string;

  // Payload snapshot (sanitized — no passwords)
  @Column({ type: 'jsonb', nullable: true })
  requestBody: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  changes: Record<string, any> | null; // diff of what changed

  // Description
  @Column({ nullable: true })
  description: string;

  // Error info (if action failed)
  @Column({ nullable: true })
  errorMessage: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
