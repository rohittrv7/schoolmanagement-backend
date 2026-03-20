import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { School } from '../super-admin/entities/school.entity';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { EncryptionTransformer } from 'src/core/database/encryption.transformer';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { UniversalLoginDto } from './dto/admin-login.dto';
import { ForgotPasswordDto, ResetPasswordDto, ChangePasswordDto, AdminChangePasswordDto } from './dto/forgot-password.dto';
import { UserRole } from 'src/common/enums/user-role.enum';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { PushService } from '../notifications/push.service';
import { EmailService } from '../super-admin/email.service';

// Raw query se aane wale data ka structure define kiya
export interface TenantUserRecord {
  id: string;
  email: string;
  password?: string;
  role?: string;
  isActive?: boolean;
  status?: string;
  assignedFeatures?: string | string[]; // DB se string ya array kuch bhi aa sakta hai
  [key: string]: any; // Baaki extra fields (name, phone) ke liye
}

interface FeatureRow {
  code: string;
}

@Injectable()
export class AdminAuthService {
  constructor(
    @InjectRepository(School)
    private readonly schoolRepo: Repository<School>,
    private readonly jwtService: JwtService,
    private readonly tenantConnectionService: TenantConnectionService,
    private readonly notificationsGateway: NotificationsGateway,
    private readonly pushService: PushService,
    private readonly emailService: EmailService,
  ) {}

  async loginUniversal(dto: UniversalLoginDto) {
    // ==========================================
    // STEP 1: Master DB se School dhoondo
    // ==========================================
    const school = await this.schoolRepo
      .createQueryBuilder('school')
      .addSelect('school.dbUrl')
      .where('school.schoolCode = :schoolCode', { schoolCode: dto.schoolCode })
      .getOne();

    if (!school) {
      throw new UnauthorizedException('Invalid School Code.');
    }

    if (school.status !== 'active') {
      throw new UnauthorizedException(
        'This school account is currently inactive.',
      );
    }

    // ==========================================
    // STEP 2: Tenant DB se connect karo
    // ==========================================
    let tenantDataSource: DataSource;
    try {
      tenantDataSource = await this.tenantConnectionService.getTenantDataSource(
        school.email,
        school.dbUrl,
      );
    } catch {
      throw new InternalServerErrorException('Database connection failed.');
    }
    // ==========================================
    // STEP 3: Multi-Table Search (Admin -> Staff -> Teacher -> Student -> Parent)
    // ==========================================
    let loggedInUser: TenantUserRecord | null = null;
    let userRole: UserRole | null = null;
    let assignedFeatures: string[] = [];

    // ==========================================
    // Check 1: Kya ye ADMIN hai?
    // ==========================================
    const adminList: TenantUserRecord[] = await tenantDataSource.query(
      `SELECT * FROM "users" WHERE email = $1`,
      [dto.email],
    );

    if (adminList.length > 0) {
      loggedInUser = adminList[0];
      userRole = UserRole.ADMIN;
    }
    // ==========================================
    // Check 2: Agar Admin nahi hai, toh kya STAFF hai?
    // ==========================================
    else {
      const staffList: TenantUserRecord[] = await tenantDataSource.query(
        `SELECT * FROM "staffs" WHERE email = $1`,
        [dto.email],
      );

      if (staffList.length > 0) {
        loggedInUser = staffList[0];
        userRole = UserRole.STAFF;

        // Features processing
        if (loggedInUser.assignedFeatures) {
          assignedFeatures =
            typeof loggedInUser.assignedFeatures === 'string'
              ? loggedInUser.assignedFeatures.split(',')
              : loggedInUser.assignedFeatures;
        }
      }
      // ==========================================
      // Check 3: Agar Staff bhi nahi hai, toh kya TEACHER hai?
      // ==========================================
      else {
        const teacherList: TenantUserRecord[] = await tenantDataSource.query(
          `SELECT * FROM "teachers" WHERE email = $1`,
          [dto.email],
        );

        if (teacherList.length > 0) {
          loggedInUser = teacherList[0];
          userRole = UserRole.TEACHER;
        }
        // ==========================================
        // Check 4: Agar Teacher bhi nahi, toh kya STUDENT hai?
        // ==========================================
        else {
          const studentList: TenantUserRecord[] = await tenantDataSource.query(
            `SELECT * FROM "students" WHERE email = $1`,
            [dto.email],
          );

          if (studentList.length > 0) {
            loggedInUser = studentList[0];
            userRole = UserRole.STUDENT; // Ensure karein ki Student role enum me ho
          }
          // ==========================================
          // Check 5: Agar Student bhi nahi, toh kya PARENT hai?
          // ==========================================
          else {
            const parentList: TenantUserRecord[] = await tenantDataSource.query(
              `SELECT * FROM "parents" WHERE email = $1`,
              [dto.email],
            );

            if (parentList.length > 0) {
              loggedInUser = parentList[0];
              userRole = UserRole.PARENT;
            }
          }
        }
      }
    }

    // ==========================================
    // STEP 4: Validations & Password Check
    // ==========================================
    if (!loggedInUser) {
      throw new UnauthorizedException('Account not found in this school.');
    }

    const isActive =
      loggedInUser.isActive !== undefined
        ? loggedInUser.isActive
        : loggedInUser.status === 'active';

    if (!isActive) {
      throw new UnauthorizedException('Your account has been deactivated.');
    }

    // Password validation
    if (!loggedInUser.password) {
      throw new UnauthorizedException(
        'Invalid account state (Password missing).',
      );
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      loggedInUser.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    // ==========================================
    // STEP 5: Token Generate & Clean Return
    // ==========================================
    const transformer = new EncryptionTransformer();
    const safeEncryptedDbUrl = transformer.to(school.dbUrl);

    // ==========================================
    // STEP 5a: If STUDENT login — remove from other students' linked accounts
    // and notify them via Socket + Push notification
    // ==========================================
    if (userRole === UserRole.STUDENT && loggedInUser) {
      try {
        // Find all students who have this student in their linkedAccounts
        const allStudents: any[] = await tenantDataSource.query(
          `SELECT id, name, "linkedAccounts" FROM "students" WHERE "linkedAccounts" @> $1::jsonb`,
          [JSON.stringify([{ studentId: loggedInUser.id }])],
        );

        for (const otherStudent of allStudents) {
          // Remove this student from their linkedAccounts
          const updatedLinks = (otherStudent.linkedAccounts || []).filter(
            (acc: any) => acc.studentId !== loggedInUser!.id,
          );
          await tenantDataSource.query(
            `UPDATE "students" SET "linkedAccounts" = $1 WHERE id = $2`,
            [JSON.stringify(updatedLinks), otherStudent.id],
          );

          // MUTUAL REMOVAL: Also remove otherStudent from the logging-in student's linkedAccounts
          // This prevents the loop where every login keeps removing accounts back and forth
          const loginStudentCurrentLinks = (loggedInUser!.linkedAccounts || []).filter(
            (acc: any) => acc.studentId !== otherStudent.id,
          );
          loggedInUser!.linkedAccounts = loginStudentCurrentLinks;
          await tenantDataSource.query(
            `UPDATE "students" SET "linkedAccounts" = $1 WHERE id = $2`,
            [JSON.stringify(loginStudentCurrentLinks), loggedInUser!.id],
          );

          const notifTitle = 'Account Removed';
          const notifBody = `${loggedInUser!.name || loggedInUser!.email} logged in on another device and was removed from your linked accounts.`;

          // Real-time socket notification (if they're online)
          this.notificationsGateway.sendToStudent(otherStudent.id, 'notification', {
            title: notifTitle,
            message: notifBody,
            type: 'warning',
            data: { type: 'account_removed', removedStudentId: loggedInUser!.id },
          });

          // Web Push notification (works even when app is closed)
          await this.pushService.sendPush(otherStudent.id, {
            title: notifTitle,
            body: notifBody,
            icon: '/logo.png',
            tag: 'account-removed',
            requireInteraction: true,
            actions: [
              { action: 'view', title: 'View' },
              { action: 'dismiss', title: 'Dismiss' },
            ],
            data: { type: 'account_removed', removedStudentId: loggedInUser!.id },
          });
        }
      } catch (err) {
        // Non-fatal — login should still succeed
        console.error('[Login] Failed to process linked account removal:', err);
      }
    }

    // For parent users, fetch linked student IDs
    let linkedStudentIds: string[] = [];
    if (userRole === UserRole.PARENT) {
      const parentStudentLinks = await tenantDataSource.query(
        `SELECT "studentId" FROM "parent_students" WHERE "parentId" = $1 AND status = 'active'`,
        [loggedInUser.id],
      );
      linkedStudentIds = parentStudentLinks.map((link: any) => link.studentId);
    }

    const payload = {
      sub: loggedInUser.id,
      email: loggedInUser.email,
      role: userRole,
      schoolId: school.id,
      tenantKey: safeEncryptedDbUrl,
      features: assignedFeatures,
      ...(userRole === UserRole.PARENT && { linkedStudentIds }),
    };

    const accessToken = this.jwtService.sign(payload);

    // ==========================================
    // THE FIX: Explicitly append role during destructuring
    // ==========================================

    // 1. loggedInUser ko copy kiya AUR usme 'role' override/add kar diya
    const safeUser: Partial<TenantUserRecord> = {
      ...loggedInUser,
      role: userRole as string,
    };

    // Ab strictly password delete kar do
    delete safeUser.password;

    // 2. School ki object cleaning
    const safeSchool: Partial<School> = { ...school };
    delete safeSchool.dbUrl;

    // Background mein tenant DB warmup karo — next requests fast hongi
    this.warmupTenantDb(tenantDataSource);

    return {
      accessToken,
      user: safeUser, // 👈 Ab isme 100% role aayega!
      school: safeSchool,
    };
  }

  // Background warmup — login ke baad silently critical tables pre-fetch karo
  // Taaki user jab dashboard pe jaaye toh DB already awake ho
  private warmupTenantDb(tenantDataSource: DataSource): void {
    setImmediate(async () => {
      try {
        await Promise.all([
          tenantDataSource.query(`SELECT 1 FROM "students" LIMIT 1`),
          tenantDataSource.query(`SELECT 1 FROM "teachers" LIMIT 1`),
          tenantDataSource.query(`SELECT 1 FROM "staffs" LIMIT 1`),
          tenantDataSource.query(`SELECT 1 FROM "classes" LIMIT 1`),
        ]);
        console.log('[Warmup] Tenant DB tables pre-fetched successfully');
      } catch {
        // Non-fatal — warmup fail hone se login affect nahi hoga
      }
    });
  }

  async getMyActiveFeatures(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const featuresData = (await tenantDataSource.query(
        `SELECT code FROM "tenant_features"`,
      )) as unknown as FeatureRow[];

      const activeFeatures = featuresData.map((feature) => feature.code);

      return {
        success: true,
        message: 'Features fetched successfully.',
        features: activeFeatures,
      };
    } catch (error) {
      console.error('Failed to fetch features:', error);
      throw new InternalServerErrorException(
        'Could not retrieve your features from the school database.',
      );
    }
  }

  // ==========================================
  // FORGOT PASSWORD
  // ==========================================
  async forgotPassword(dto: ForgotPasswordDto) {
    const school = await this.schoolRepo
      .createQueryBuilder('school')
      .addSelect('school.dbUrl')
      .where('school.schoolCode = :schoolCode', { schoolCode: dto.schoolCode })
      .getOne();

    if (!school) throw new NotFoundException('School not found');

    const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(school.email, school.dbUrl);

    // Find user across all tables
    const tables = [
      { table: 'users', role: 'ADMIN' },
      { table: 'staffs', role: 'STAFF' },
      { table: 'teachers', role: 'TEACHER' },
      { table: 'students', role: 'STUDENT' },
    ];

    let foundUser: any = null;
    let foundTable = '';
    for (const { table } of tables) {
      const rows = await tenantDataSource.query(`SELECT id, email FROM "${table}" WHERE email = $1`, [dto.email]);
      if (rows.length > 0) { foundUser = rows[0]; foundTable = table; break; }
    }

    if (!foundUser) {
      // Don't reveal if user exists — return success anyway
      return { success: true, message: 'If this email exists, a reset link has been sent.' };
    }

    // Generate reset token and store in tenant DB (expires in 1 hour)
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    // Store token in a simple password_reset_tokens table (create if not exists)
    await tenantDataSource.query(`
      CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        email VARCHAR NOT NULL,
        "tableSource" VARCHAR NOT NULL,
        token VARCHAR NOT NULL UNIQUE,
        "expiresAt" TIMESTAMP NOT NULL,
        used BOOLEAN DEFAULT false,
        "createdAt" TIMESTAMP DEFAULT now()
      )
    `);

    await tenantDataSource.query(
      `INSERT INTO "password_reset_tokens" (email, "tableSource", token, "expiresAt") VALUES ($1, $2, $3, $4)`,
      [dto.email, foundTable, token, expiresAt],
    );

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/$/, ''); // First origin use karo, trailing slash hata do
    const resetLink = `${frontendUrl}/reset-password?token=${token}&school=${dto.schoolCode}`;

    await this.emailService.sendPasswordResetEmail(dto.email, resetLink);

    return { success: true, message: 'If this email exists, a reset link has been sent.' };
  }

  // ==========================================
  // RESET PASSWORD
  // ==========================================
  async resetPassword(dto: ResetPasswordDto, schoolCode: string) {
    const school = await this.schoolRepo
      .createQueryBuilder('school')
      .addSelect('school.dbUrl')
      .where('school.schoolCode = :schoolCode', { schoolCode })
      .getOne();

    if (!school) throw new NotFoundException('School not found');

    const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(school.email, school.dbUrl);

    const rows = await tenantDataSource.query(
      `SELECT * FROM "password_reset_tokens" WHERE token = $1 AND used = false AND "expiresAt" > now()`,
      [dto.token],
    );

    if (rows.length === 0) throw new BadRequestException('Invalid or expired reset token');

    const resetRecord = rows[0];
    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);

    await tenantDataSource.query(
      `UPDATE "${resetRecord.tableSource}" SET password = $1 WHERE email = $2`,
      [hashedPassword, resetRecord.email],
    );

    await tenantDataSource.query(
      `UPDATE "password_reset_tokens" SET used = true WHERE token = $1`,
      [dto.token],
    );

    return { success: true, message: 'Password reset successfully' };
  }

  // ==========================================
  // CHANGE OWN PASSWORD
  // ==========================================
  async changePassword(user: CurrentUserPayload, dto: ChangePasswordDto) {
    const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);

    const tableMap: Record<string, string> = {
      ADMIN: 'users', STAFF: 'staffs', TEACHER: 'teachers', STUDENT: 'students', PARENT: 'parents',
    };
    const table = tableMap[user.role] ?? 'users';

    const rows = await tenantDataSource.query(`SELECT password FROM "${table}" WHERE id = $1`, [user.id]);
    if (rows.length === 0) throw new NotFoundException('User not found');

    const isValid = await bcrypt.compare(dto.currentPassword, rows[0].password);
    if (!isValid) throw new BadRequestException('Current password is incorrect');

    const hashed = await bcrypt.hash(dto.newPassword, 10);
    await tenantDataSource.query(`UPDATE "${table}" SET password = $1 WHERE id = $2`, [hashed, user.id]);

    return { success: true, message: 'Password changed successfully' };
  }

  // ==========================================
  // ADMIN CHANGE PASSWORD FOR STAFF/TEACHER/STUDENT
  // ==========================================
  async adminChangePassword(user: CurrentUserPayload, dto: AdminChangePasswordDto) {
    if (user.role !== 'ADMIN') throw new UnauthorizedException('Only admins can change other users passwords');

    const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);

    const tableMap: Record<string, string> = {
      STAFF: 'staffs', TEACHER: 'teachers', STUDENT: 'students',
    };
    const table = tableMap[dto.role.toUpperCase()];
    if (!table) throw new BadRequestException('Invalid role. Must be STAFF, TEACHER, or STUDENT');

    const rows = await tenantDataSource.query(`SELECT id FROM "${table}" WHERE id = $1`, [dto.userId]);
    if (rows.length === 0) throw new NotFoundException('User not found');

    const hashed = await bcrypt.hash(dto.newPassword, 10);
    await tenantDataSource.query(`UPDATE "${table}" SET password = $1 WHERE id = $2`, [hashed, dto.userId]);

    return { success: true, message: 'Password updated successfully' };
  }

  // ==========================================
  // GET / UPDATE PROFILE
  // ==========================================
  async getProfile(user: CurrentUserPayload) {
    const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);

    const tableMap: Record<string, string> = {
      ADMIN: 'users', STAFF: 'staffs', TEACHER: 'teachers', STUDENT: 'students', PARENT: 'parents',
    };
    const table = tableMap[user.role] ?? 'users';

    const rows = await tenantDataSource.query(`SELECT * FROM "${table}" WHERE id = $1`, [user.id]);
    if (rows.length === 0) throw new NotFoundException('Profile not found');

    const profile = { ...rows[0] };
    delete profile.password;
    return { success: true, profile };
  }

  // ==========================================
  // DASHBOARD STATS
  // ==========================================
  async getDashboardStats(user: CurrentUserPayload) {
    const db = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);

    const [
      studentRows,
      teacherRows,
      staffRows,
      classRows,
      feeRows,
      pendingPaymentRows,
      announcementRows,
    ] = await Promise.all([
      db.query(`SELECT COUNT(*) as count FROM students WHERE status = 'active'`),
      db.query(`SELECT COUNT(*) as count FROM teachers WHERE status = 'active'`),
      db.query(`SELECT COUNT(*) as count FROM staffs WHERE status = 'active'`),
      db.query(`SELECT COUNT(*) as count FROM classes WHERE status = 'active'`),
      db.query(`SELECT COALESCE(SUM(amount), 0) as total FROM payment_submissions WHERE status = 'approved'`),
      db.query(`SELECT COUNT(*) as count FROM payment_submissions WHERE status = 'pending'`),
      db.query(`SELECT id, title, type, "targetAudience", "createdAt" FROM announcements WHERE status = 'active' ORDER BY "createdAt" DESC LIMIT 5`),
    ]);

    return {
      success: true,
      stats: {
        totalStudents: parseInt(studentRows[0]?.count ?? '0'),
        totalTeachers: parseInt(teacherRows[0]?.count ?? '0'),
        totalStaff: parseInt(staffRows[0]?.count ?? '0'),
        totalClasses: parseInt(classRows[0]?.count ?? '0'),
        feesCollected: parseFloat(feeRows[0]?.total ?? '0'),
        pendingPayments: parseInt(pendingPaymentRows[0]?.count ?? '0'),
        recentAnnouncements: announcementRows,
      },
    };
  }

  async updateProfile(user: CurrentUserPayload, data: Record<string, any>) {
    const tenantDataSource = await this.tenantConnectionService.getTenantDataSource(user.email, user.dbUrl);

    const tableMap: Record<string, string> = {
      ADMIN: 'users', STAFF: 'staffs', TEACHER: 'teachers', STUDENT: 'students', PARENT: 'parents',
    };
    const table = tableMap[user.role] ?? 'users';

    // Whitelist allowed fields
    const allowed = ['name', 'fullName', 'phone', 'address', 'avatarUrl', 'bio'];
    const updates: Record<string, any> = {};
    for (const key of allowed) {
      if (data[key] !== undefined) updates[key] = data[key];
    }

    if (Object.keys(updates).length === 0) throw new BadRequestException('No valid fields to update');

    const setClauses = Object.keys(updates).map((k, i) => `"${k}" = $${i + 2}`).join(', ');
    const values = [user.id, ...Object.values(updates)];

    await tenantDataSource.query(`UPDATE "${table}" SET ${setClauses} WHERE id = $1`, values);

    return { success: true, message: 'Profile updated successfully' };
  }
}
