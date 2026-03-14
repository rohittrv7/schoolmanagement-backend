import {
  Injectable,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { School } from '../super-admin/entities/school.entity';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { EncryptionTransformer } from 'src/core/database/encryption.transformer';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { UniversalLoginDto } from './dto/admin-login.dto';
import { UserRole } from 'src/common/enums/user-role.enum';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { PushService } from '../notifications/push.service';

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

    return {
      accessToken,
      user: safeUser, // 👈 Ab isme 100% role aayega!
      school: safeSchool,
    };
  }

  async getMyActiveFeatures(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      // Seedha Tenant DB se query chalegi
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
}
