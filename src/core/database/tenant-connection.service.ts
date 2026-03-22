import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { Announcement } from 'src/modules/announcements/entities/announcement.entity';
import { Attendance } from 'src/modules/attendance/entities/attendance.entity';
import { SchoolClass } from 'src/modules/classes/entities/class.entity';
import { FeeReceipt } from 'src/modules/fees/entities/fee-receipt.entity';
import { FeeRecord } from 'src/modules/fees/entities/fee-record.entity';
import { FeeStructure } from 'src/modules/fees/entities/fee-structure.entity';
import { PaymentSubmission } from 'src/modules/fees/entities/payment-submission.entity';
import { Book } from 'src/modules/library/entities/book.entity';
import { BookIssue } from 'src/modules/library/entities/book-issue.entity';
import { BookReturn } from 'src/modules/library/entities/book-return.entity';
import { Fine } from 'src/modules/library/entities/fine.entity';
import { Reservation } from 'src/modules/library/entities/reservation.entity';
// import { Mark } from 'src/modules/marks/entities/mark.entity'; // Exam/Rank feature — disabled
import { Parent } from 'src/modules/parents/entities/parent.entity';
import { ParentStudent } from 'src/modules/parents/entities/parent-student.entity';
import { Schedule } from 'src/modules/schedules/entities/schedule.entity';
import { Staff } from 'src/modules/staff/entities/staff.entity';
import { Student } from 'src/modules/students/entities/student.entity';
import { Teacher } from 'src/modules/teachers/entities/teacher.entity';
import { DataSource } from 'typeorm';

@Injectable()
export class TenantConnectionService {
  // Ye Map pehle se bane hue connections ko yaad rakhega (Cache)
  private dataSources: Map<string, DataSource> = new Map();
  // In-flight connection promises — prevents duplicate connections for same tenant
  private connecting: Map<string, Promise<DataSource>> = new Map();

  constructor() {
    // Har 4 minute mein sab active connections ko ping karo
    // Neon free tier 5 min idle pe sleep karta hai — ye usse rokta hai
    setInterval(() => this.keepAliveAll(), 4 * 60 * 1000);
  }

  private async keepAliveAll(): Promise<void> {
    if (this.dataSources.size === 0) return;
    const entries = Array.from(this.dataSources.entries());
    await Promise.allSettled(
      entries.map(async ([key, ds]) => {
        try {
          if (ds.isInitialized) {
            await ds.query('SELECT 1');
          }
        } catch {
          // Connection dead — remove it so next request reconnects fresh
          this.dataSources.delete(key);
        }
      }),
    );
  }

  async getTenantDataSource(
    tenantKey: string,
    dbUrl: string,
  ): Promise<DataSource> {
    // Guard: dbUrl must be present
    if (!dbUrl) {
      console.error(`[TenantDB] ❌ dbUrl missing for tenant: ${tenantKey}. Possible causes: expired token, ENCRYPTION_KEY mismatch, or school not registered.`);
      throw new InternalServerErrorException(
        'Failed to connect to the School Database.',
      );
    }

    // Mask URL for safe logging (show only host, hide credentials)
    let maskedUrl = dbUrl;
    try {
      const u = new URL(dbUrl);
      maskedUrl = `${u.protocol}//*****@${u.host}${u.pathname}`;
    } catch { /* not a valid URL, log as-is */ }

    // 1. Cache HIT — connection already exists and is active
    if (this.dataSources.has(tenantKey)) {
      const existingDataSource = this.dataSources.get(tenantKey);
      if (existingDataSource && existingDataSource.isInitialized) {
        console.log(`[TenantDB] ✅ Cache HIT — reusing connection for: ${tenantKey}`);
        return existingDataSource;
      }
      // Stale entry — remove it so we reconnect cleanly
      console.warn(`[TenantDB] ⚠️ Stale connection found for: ${tenantKey} — reconnecting`);
      this.dataSources.delete(tenantKey);
    }

    // 2. Deduplication — agar same tenant ke liye connection already ban raha hai,
    //    to naya mat banao, usi promise ka wait karo (prevents 6x parallel connections)
    if (this.connecting.has(tenantKey)) {
      console.log(`[TenantDB] ⏳ Connection in-progress for: ${tenantKey} — waiting...`);
      return this.connecting.get(tenantKey)!;
    }

    // 3. Cache MISS — create new connection
    const safeDbUrl = String(dbUrl || '');
    const isCloudDb = safeDbUrl.includes('neon.tech') ||
      safeDbUrl.includes('supabase.co') ||
      safeDbUrl.includes('render.com') ||
      safeDbUrl.includes('railway.app') ||
      safeDbUrl.includes('amazonaws.com') ||
      safeDbUrl.includes('sslmode=require');

    const dataSource = new DataSource({
      type: 'postgres',
      url: safeDbUrl,
      ssl: isCloudDb ? { rejectUnauthorized: false } : false,
      extra: {
        max: 5,
        min: 1,
        idleTimeoutMillis: 60000,
        connectionTimeoutMillis: 15000,  // 15s — enough for Neon cold start
        statement_timeout: 30000,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000,
      },
      entities: [
        Student,
        Staff,
        Teacher,
        SchoolClass,
        Announcement,
        Schedule,
        Attendance,
        FeeStructure,
        FeeRecord,
        PaymentSubmission,
        FeeReceipt,
        Book,
        BookIssue,
        BookReturn,
        Fine,
        Reservation,
        Parent,
        ParentStudent,
      ],
      synchronize: true,
    });

    console.log(`[TenantDB] 🔌 Cache MISS — connecting to DB for: ${tenantKey} | host: ${maskedUrl}`);

    const tryConnect = async (attempt: number): Promise<DataSource> => {
      try {
        await dataSource.initialize();
        this.dataSources.set(tenantKey, dataSource);
        this.connecting.delete(tenantKey);
        console.log(`[TenantDB] ✅ Connected successfully for: ${tenantKey}${attempt > 1 ? ` (attempt ${attempt})` : ''}`);
        return dataSource;
      } catch (error: any) {
        const code = error?.code ?? 'UNKNOWN';
        // Retry once on timeout/connection errors (Neon cold start)
        if (attempt === 1 && ['ETIMEDOUT', 'ECONNRESET', 'ENOTFOUND'].includes(code) === false) {
          console.warn(`[TenantDB] ⚠️ Attempt ${attempt} failed for: ${tenantKey} (${code}) — retrying in 2s...`);
          await new Promise((r) => setTimeout(r, 2000));
          // Reset dataSource for retry
          if (dataSource.isInitialized) await dataSource.destroy().catch(() => {});
          return tryConnect(2);
        }
        this.connecting.delete(tenantKey);
        const msg = error?.message ?? String(error);
        console.error(
          `[TenantDB] ❌ Connection FAILED for: ${tenantKey}\n` +
          `  Host:  ${maskedUrl}\n` +
          `  Code:  ${code}\n` +
          `  Error: ${msg}\n` +
          `  Hint:  ${
            code === 'ENOTFOUND'
              ? 'DNS resolution failed — DB host does not exist or is unreachable. Check if the Neon/Supabase project is active.'
              : code === 'ECONNREFUSED'
              ? 'Connection refused — DB server is down or port is blocked.'
              : code === 'ETIMEDOUT'
              ? 'Connection timed out — DB is sleeping or network is slow.'
              : 'Check DB URL, credentials, and network connectivity.'
          }`,
        );
        throw new InternalServerErrorException('Failed to connect to the School Database.');
      }
    };

    const connectPromise = tryConnect(1);

    // Store the in-flight promise so parallel requests wait on it
    this.connecting.set(tenantKey, connectPromise);
    return connectPromise;
  }

  // School delete/deactivate hone par connection close karne ke liye
  async destroyTenantConnection(tenantKey: string) {
    if (this.dataSources.has(tenantKey)) {
      const dataSource = this.dataSources.get(tenantKey);
      if (dataSource && dataSource.isInitialized) {
        await dataSource.destroy();
      }
      this.dataSources.delete(tenantKey);
    }
  }
}
