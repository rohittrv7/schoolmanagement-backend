import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, FindManyOptions, Between, Like } from 'typeorm';
import { AuditLog, AuditAction } from './entities/audit-log.entity';

export interface CreateAuditLogDto {
  actorId?: string;
  actorEmail?: string;
  actorRole?: string;
  schoolId?: string;
  action: AuditAction | string;
  entity?: string;
  entityId?: string;
  method?: string;
  route?: string;
  statusCode?: number;
  ip?: string;
  requestBody?: Record<string, any> | null;
  changes?: Record<string, any> | null;
  description?: string;
  errorMessage?: string;
}

export interface AuditLogQueryDto {
  schoolId?: string;
  actorId?: string;
  actorRole?: string;
  action?: string;
  entity?: string;
  from?: string; // ISO date
  to?: string;   // ISO date
  page?: number;
  limit?: number;
}

// Fields to strip from request bodies before storing
const SENSITIVE_KEYS = ['password', 'newPassword', 'oldPassword', 'token', 'accessToken', 'refreshToken', 'secret'];

function sanitizeBody(body: any): Record<string, any> | null {
  if (!body || typeof body !== 'object') return null;
  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(body)) {
    if (SENSITIVE_KEYS.some((k) => key.toLowerCase().includes(k.toLowerCase()))) {
      sanitized[key] = '[REDACTED]';
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly repo: Repository<AuditLog>,
  ) {}

  async log(dto: CreateAuditLogDto): Promise<void> {
    try {
      const entry = this.repo.create({
        ...dto,
        requestBody: dto.requestBody ? sanitizeBody(dto.requestBody) : null,
      });
      await this.repo.save(entry);
    } catch (err) {
      // Never let audit log failure crash the main request
      console.error('[AuditLog] Failed to save log:', err?.message);
    }
  }

  async findAll(query: AuditLogQueryDto) {
    const { schoolId, actorId, actorRole, action, entity, from, to, page = 1, limit = 50 } = query;

    const where: FindManyOptions<AuditLog>['where'] = {};

    if (schoolId) (where as any).schoolId = schoolId;
    if (actorId) (where as any).actorId = actorId;
    if (actorRole) (where as any).actorRole = actorRole;
    if (action) (where as any).action = action;
    if (entity) (where as any).entity = entity;
    if (from && to) {
      (where as any).createdAt = Between(new Date(from), new Date(to));
    }

    const [data, total] = await this.repo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      take: Math.min(limit, 200),
      skip: (page - 1) * Math.min(limit, 200),
    });

    return {
      data,
      total,
      page,
      limit: Math.min(limit, 200),
      totalPages: Math.ceil(total / Math.min(limit, 200)),
    };
  }

  async getStats(schoolId?: string) {
    const qb = this.repo.createQueryBuilder('log');
    if (schoolId) qb.where('log.schoolId = :schoolId', { schoolId });

    const total = await qb.getCount();

    const byAction = await this.repo
      .createQueryBuilder('log')
      .select('log.action', 'action')
      .addSelect('COUNT(*)', 'count')
      .where(schoolId ? 'log.schoolId = :schoolId' : '1=1', { schoolId })
      .groupBy('log.action')
      .orderBy('count', 'DESC')
      .getRawMany();

    const byRole = await this.repo
      .createQueryBuilder('log')
      .select('log.actorRole', 'role')
      .addSelect('COUNT(*)', 'count')
      .where(schoolId ? 'log.schoolId = :schoolId' : '1=1', { schoolId })
      .groupBy('log.actorRole')
      .orderBy('count', 'DESC')
      .getRawMany();

    const byEntity = await this.repo
      .createQueryBuilder('log')
      .select('log.entity', 'entity')
      .addSelect('COUNT(*)', 'count')
      .where(schoolId ? 'log.schoolId = :schoolId' : '1=1', { schoolId })
      .groupBy('log.entity')
      .orderBy('count', 'DESC')
      .getRawMany();

    const recentErrors = await this.repo.find({
      where: schoolId
        ? { schoolId, ...(({ statusCode: undefined }) as any) }
        : {},
      order: { createdAt: 'DESC' },
      take: 10,
    });

    return { total, byAction, byRole, byEntity };
  }
}
