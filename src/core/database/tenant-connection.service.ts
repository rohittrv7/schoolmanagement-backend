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
      console.error(`[Error] dbUrl is missing for tenant: ${tenantKey}. Token may be expired or ENCRYPTION_KEY mismatch.`);
      throw new InternalServerErrorException(
        'Failed to connect to the School Database.',
      );
    }

    // 1. Agar connection pehle se hai aur active hai, to usi ko return kardo (Super Fast!)
    if (this.dataSources.has(tenantKey)) {
      const existingDataSource = this.dataSources.get(tenantKey);
      if (existingDataSource && existingDataSource.isInitialized) {
        console.log(`[Cache HIT] Reusing DB connection for tenant: ${tenantKey}`);
        return existingDataSource;
      }
      // Stale entry — remove it so we reconnect cleanly
      this.dataSources.delete(tenantKey);
    }

    // 2. Agar connection nahi hai, to naya banao
    // SSL sirf cloud DBs ke liye (neon, supabase, render, etc.) - local ke liye nahi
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
        // Pool settings — keeps connections alive so next request is instant
        max: 5,                          // max pool size per tenant
        min: 1,                          // keep at least 1 connection alive
        idleTimeoutMillis: 60000,        // close idle connections after 60s
        connectionTimeoutMillis: 8000,   // fail fast if can't connect in 8s
        statement_timeout: 15000,
        // Neon serverless: send keepalive to prevent cold starts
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
        // Mark, // Exam/Rank feature — disabled
        Parent,
        ParentStudent,
      ],
      synchronize: true,
    });

    try {
      console.log(`[Cache MISS] Creating new DB connection for tenant: ${tenantKey}`);
      await dataSource.initialize();
      // Naye connection ko Map me save kar lo taaki agli baar jaldi mil jaye
      this.dataSources.set(tenantKey, dataSource);
      console.log(`[Success] Connected to DB for tenant: ${tenantKey}`);
      return dataSource;
    } catch (error) {
      console.error(`[Error] DB Connection failed for ${tenantKey}:`, error);
      throw new InternalServerErrorException(
        'Failed to connect to the School Database.',
      );
    }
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
