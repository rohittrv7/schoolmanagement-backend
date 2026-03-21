import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CommonModule } from './common/common.module';
import { DatabaseModule } from './core/database/database.module';
import { SuperAdminModule } from './modules/super-admin/super-admin.module';
import { AdminAuthModule } from './modules/admin-auth/admin-auth.module';
import { StudentsModule } from './modules/students/students.module';
import { StaffModule } from './modules/staff/staff.module';
import { TeachersModule } from './modules/teachers/teachers.module';
import { ClassesModule } from './modules/classes/classes.module';
import { AnnouncementsModule } from './modules/announcements/announcements.module';
import { SchedulesModule } from './modules/schedules/schedules.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { FeesModule } from './modules/fees/fees.module';
import { LibraryModule } from './modules/library/library.module';
import { ParentsModule } from './modules/parents/parents.module';
// import { MarksModule } from './modules/marks/marks.module'; // Exam/Rank feature — disabled
import { RedisModule } from './modules/security/redis.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { MonitorModule } from './modules/monitor/monitor.module';
// import { AuditLogModule } from './modules/audit-log/audit-log.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Redis configuration for caching and rate limiting
    RedisModule,

    // Database module for tenant connections
    DatabaseModule,

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        url: configService.get<string>('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: true,
        ssl: {
          rejectUnauthorized: false,
        },
      }),
    }),

    // Database 1: Super Admin (Settings & School List)

    CommonModule,
    SuperAdminModule,
    AdminAuthModule,
    StudentsModule,
    StaffModule,
    TeachersModule,
    ClassesModule,
    AnnouncementsModule,
    SchedulesModule,
    AttendanceModule,
    FeesModule,
    LibraryModule,
    ParentsModule,
    // MarksModule, // Exam/Rank feature — disabled
    NotificationsModule,
    MonitorModule,
    // AuditLogModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
