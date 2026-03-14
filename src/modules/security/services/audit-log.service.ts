import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../entities/audit-log.entity';

export interface AuditLogData {
  userId: string;
  userRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  metadata?: any;
  ipAddress: string;
  userAgent?: string;
  result: 'success' | 'failure';
  errorMessage?: string;
}

@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLog)
    private auditLogRepository: Repository<AuditLog>,
  ) {}

  /**
   * Create an audit log entry
   */
  async log(data: AuditLogData): Promise<void> {
    try {
      const auditLog = this.auditLogRepository.create(data);
      await this.auditLogRepository.save(auditLog);
    } catch (error) {
      // Log to console if database logging fails
      console.error('Failed to create audit log:', error);
    }
  }

  /**
   * Log authentication attempt
   */
  async logAuthentication(
    userId: string,
    userRole: string,
    ipAddress: string,
    userAgent: string,
    success: boolean,
    errorMessage?: string,
  ): Promise<void> {
    await this.log({
      userId,
      userRole,
      action: 'AUTHENTICATION',
      resourceType: 'AUTH',
      ipAddress,
      userAgent,
      result: success ? 'success' : 'failure',
      errorMessage,
    });
  }

  /**
   * Log authorization failure
   */
  async logAuthorizationFailure(
    userId: string,
    userRole: string,
    action: string,
    resourceType: string,
    resourceId: string,
    ipAddress: string,
  ): Promise<void> {
    await this.log({
      userId,
      userRole,
      action,
      resourceType,
      resourceId,
      ipAddress,
      result: 'failure',
      errorMessage: 'Insufficient permissions',
    });
  }

  /**
   * Log critical operation
   */
  async logCriticalOperation(
    userId: string,
    userRole: string,
    action: string,
    resourceType: string,
    resourceId: string,
    metadata: any,
    ipAddress: string,
  ): Promise<void> {
    await this.log({
      userId,
      userRole,
      action,
      resourceType,
      resourceId,
      metadata,
      ipAddress,
      result: 'success',
    });
  }

  /**
   * Query audit logs with filters
   */
  async findLogs(filters: {
    userId?: string;
    action?: string;
    resourceType?: string;
    result?: 'success' | 'failure';
    startDate?: Date;
    endDate?: Date;
    page?: number;
    pageSize?: number;
  }): Promise<{ logs: AuditLog[]; total: number }> {
    const query = this.auditLogRepository.createQueryBuilder('log');

    if (filters.userId) {
      query.andWhere('log.userId = :userId', { userId: filters.userId });
    }

    if (filters.action) {
      query.andWhere('log.action = :action', { action: filters.action });
    }

    if (filters.resourceType) {
      query.andWhere('log.resourceType = :resourceType', {
        resourceType: filters.resourceType,
      });
    }

    if (filters.result) {
      query.andWhere('log.result = :result', { result: filters.result });
    }

    if (filters.startDate) {
      query.andWhere('log.timestamp >= :startDate', {
        startDate: filters.startDate,
      });
    }

    if (filters.endDate) {
      query.andWhere('log.timestamp <= :endDate', {
        endDate: filters.endDate,
      });
    }

    const page = filters.page || 1;
    const pageSize = Math.min(filters.pageSize || 20, 100);
    const skip = (page - 1) * pageSize;

    query.orderBy('log.timestamp', 'DESC').skip(skip).take(pageSize);

    const [logs, total] = await query.getManyAndCount();

    return { logs, total };
  }
}
