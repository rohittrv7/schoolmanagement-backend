import {
  Injectable,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { School } from './entities/school.entity';
import { PlatformSetting } from './entities/setting.entity';
import { SuperAdmin } from './entities/super-admin.entity';
import {
  CreateSchoolDto,
  UpdateSettingsDto,
  UpdateProfileDto,
} from './dto/super-admin.dto';
import { LoginAdminDto, SetupAdminDto } from './dto/super-admin-auth.dto';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Feature } from './entities/feature.entity';
import { TenantConnectionService } from 'src/core/database/tenant-connection.service';
import { EmailService } from './email.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';

@Injectable()
export class SuperAdminService {
  constructor(
    @InjectRepository(School)
    private readonly schoolRepo: Repository<School>,
    @InjectRepository(PlatformSetting)
    private readonly settingsRepo: Repository<PlatformSetting>,
    @InjectRepository(SuperAdmin)
    private readonly adminRepo: Repository<SuperAdmin>,
    @InjectRepository(Feature)
    private readonly featureRepo: Repository<Feature>,
    private jwtService: JwtService,
    private readonly tenantConnectionService: TenantConnectionService,
    private emailService: EmailService,
    private readonly notificationsGateway: NotificationsGateway,
  ) {}

  async onModuleInit() {
    await this.seedDefaultFeatures();
  }

  private async seedDefaultFeatures() {
    // isDefault hata diya gaya hai
    console.log('sedding..........');
    const featuresList = [
      { name: 'Dashboard', code: 'DASHBOARD' },
      { name: 'Staff', code: 'STAFF' },
      { name: 'Teacher', code: 'TEACHER' },
      { name: 'Student', code: 'STUDENT' },
      { name: 'Schedule', code: 'SCHEDULE' },
      { name: 'Class', code: 'CLASS' },
      { name: 'Announcement', code: 'ANNOUNCEMENT' },
      { name: 'Fee Management', code: 'FEE_MANAGEMENT' },
    ];

    for (const feature of featuresList) {
      const exists = await this.featureRepo.findOne({
        where: { code: feature.code },
      });
      if (!exists) {
        const newFeature = this.featureRepo.create(feature);
        await this.featureRepo.save(newFeature);
      }
    }
    console.log(
      '[SuperAdminService] Database Features Seeded Successfully! 🌱',
    );
  }

  async getAllFeatures() {
    const features = await this.featureRepo.find();
    return {
      success: true,
      message: 'Features retrieved successfully',
      features,
    };
  }

  async setupFirstAdmin(dto: SetupAdminDto) {
    const existingAdmin = await this.adminRepo.findOne({ where: {} });
    if (existingAdmin) {
      throw new ConflictException(
        'Super Admin already exists. You cannot create another one directly.',
      );
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const newAdmin = this.adminRepo.create({
      fullName: dto.fullName,
      email: dto.email,
      password: hashedPassword,
    });

    const savedAdmin = await this.adminRepo.save(newAdmin);

    // Response me password na jaye, isliye hata rahe hain
    return {
      success: true,
      message: 'Super Admin created successfully',
      admin: savedAdmin,
    };
  }

  // 2. LOGIN: Super Admin Login & JWT Generation
  async loginAdmin(dto: LoginAdminDto) {
    // IMPORTANT: Kyunki password 'select: false' hai, hume usko explicitly mangna padega
    const admin = await this.adminRepo
      .createQueryBuilder('admin')
      .addSelect('admin.password') // Password field DB se nikalne ke liye
      .where('admin.email = :email', { email: dto.email })
      .getOne();

    if (!admin) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    // Bcrypt se password match karein
    const isPasswordValid = await bcrypt.compare(dto.password, admin.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    // JWT Payload (Token ke andar ka data)
    const payload = {
      sub: admin.id,
      email: admin.email,
      role: 'SUPER_ADMIN',
    };

    const accessToken = this.jwtService.sign(payload);

    // Password response se hata dein

    return {
      accessToken,
      user: {
        id: admin.id,
        fullName: admin.fullName,
        email: admin.email,
        avatarUrl: admin.avatarUrl,
        role: 'SUPER_ADMIN',
      },
    };
  }

  // SCHOOL MANAGEMENT APIs
  private generateRandomSchoolId(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async addSchool(dto: CreateSchoolDto) {
    // 1. Check in Master DB if email already exists
    const existing = await this.schoolRepo.findOne({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException('School with this email already exists.');
    }

    // ==========================================
    // 2. GENERATE OR VALIDATE SCHOOL CODE
    // ==========================================
    let newSchoolId = '';

    if (dto.schoolCode) {
      // Super admin provided a custom school code — just check uniqueness
      const existingCode = await this.schoolRepo.findOne({
        where: { schoolCode: dto.schoolCode },
      });
      if (existingCode) {
        throw new ConflictException(
          `School code "${dto.schoolCode}" is already in use. Please choose a different one.`,
        );
      }
      newSchoolId = dto.schoolCode;
    } else {
      // Auto-generate a unique 6-digit numeric code
      let isUnique = false;
      while (!isUnique) {
        newSchoolId = this.generateRandomSchoolId();
        const existingId = await this.schoolRepo.findOne({
          where: { schoolCode: newSchoolId },
        });
        if (!existingId) isUnique = true;
      }
    }

    // 3. Generate a random password for the Principal
    const plainPassword = Math.random().toString(36).slice(-8);
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    // ==========================================
    // 4. DYNAMIC CONNECTION TO NEW SCHOOL DB
    // ==========================================
    const tenantDataSource = new DataSource({
      type: 'postgres',
      url: dto.dbUrl,
      ssl: dto.dbUrl.includes('neon.tech') || dto.dbUrl.includes('supabase.co') || dto.dbUrl.includes('sslmode=require')
        ? { rejectUnauthorized: false }
        : false,
      extra: {
        connectionTimeoutMillis: 10000,
        statement_timeout: 10000,
      },
    });

    try {
      await tenantDataSource.initialize();

      await tenantDataSource.query(`
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          "fullName" VARCHAR NOT NULL,
          email VARCHAR UNIQUE NOT NULL,
          password VARCHAR NOT NULL,
          role VARCHAR DEFAULT 'ADMIN',
          "isActive" BOOLEAN DEFAULT true,
          "createdAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        )
      `);

      await tenantDataSource.query(
        `INSERT INTO users ("fullName", email, password, role) VALUES ($1, $2, $3, $4)`,
        [dto.principalName, dto.email, hashedPassword, 'ADMIN'],
      );

      // Email bhejne wala function call
      await this.emailService.sendPasswordEmail(dto.email, plainPassword);
      await tenantDataSource.destroy();
    } catch (error) {
      console.error('Tenant DB Setup Error:', error);
      if (tenantDataSource.isInitialized) {
        await tenantDataSource.destroy();
      }
      throw new InternalServerErrorException(
        'Failed to connect or setup the School Database. Please verify the DB URL.',
      );
    }

    // ==========================================
    // 5. SAVE IN MASTER DB (With School ID & Encrypted DB URL)
    // ==========================================
    const newSchool = this.schoolRepo.create({
      ...dto,
      schoolCode: newSchoolId,
    });

    const savedSchool = await this.schoolRepo.save(newSchool);

    // 6. Security: Remove dbUrl from the response object
    const schoolResponse = { ...savedSchool };
    delete (schoolResponse as Partial<School>).dbUrl;

    return {
      success: true,
      message: 'School and Principal database created successfully.',
      school: schoolResponse, // Isme ab 6-digit schoolId bhi hoga
      principalCredentials: {
        email: dto.email,
        password: plainPassword,
        schoolCode: newSchoolId, // SuperAdmin ko dikhane ke liye
      },
    };
  }

  async getSchoolStats(schoolId: string) {
    const school = await this.schoolRepo
      .createQueryBuilder('school')
      .addSelect('school.dbUrl')
      .where('school.id = :id', { id: schoolId })
      .getOne();

    if (!school) throw new NotFoundException('School not found.');

    try {
      const ds = await this.tenantConnectionService.getTenantDataSource(
        school.email,
        school.dbUrl,
      );

      const [studentRes, teacherRes, staffRes] = await Promise.all([
        ds.query(`SELECT COUNT(*) as count FROM students`),
        ds.query(`SELECT COUNT(*) as count FROM teachers`),
        ds.query(`SELECT COUNT(*) as count FROM staff`),
      ]);

      return {
        success: true,
        stats: {
          students: parseInt(studentRes[0]?.count ?? '0', 10),
          teachers: parseInt(teacherRes[0]?.count ?? '0', 10),
          staff: parseInt(staffRes[0]?.count ?? '0', 10),
        },
      };
    } catch {
      // If tenant DB unreachable, return zeros gracefully
      return {
        success: true,
        stats: { students: 0, teachers: 0, staff: 0 },
      };
    }
  }

  async getAllSchoolsWithStats() {
    const schools = await this.schoolRepo
      .createQueryBuilder('school')
      .addSelect('school.dbUrl')
      .orderBy('school.createdAt', 'DESC')
      .getMany();

    const results = await Promise.allSettled(
      schools.map(async (school) => {
        let stats = { students: 0, teachers: 0, staff: 0 };
        try {
          const ds = await this.tenantConnectionService.getTenantDataSource(
            school.email,
            school.dbUrl,
          );
          const [studentRes, teacherRes, staffRes] = await Promise.all([
            ds.query(`SELECT COUNT(*) as count FROM students`),
            ds.query(`SELECT COUNT(*) as count FROM teachers`),
            ds.query(`SELECT COUNT(*) as count FROM staff`),
          ]);
          stats = {
            students: parseInt(studentRes[0]?.count ?? '0', 10),
            teachers: parseInt(teacherRes[0]?.count ?? '0', 10),
            staff: parseInt(staffRes[0]?.count ?? '0', 10),
          };
        } catch {
          // Tenant DB unreachable — keep zeros
        }
        const { dbUrl: _dbUrl, ...safeSchool } = school as any;
        return { ...safeSchool, ...stats };
      }),
    );

    return results.map((r) => (r.status === 'fulfilled' ? r.value : null)).filter(Boolean);
  }

  async getAllSchools() {
    // Ye list dashboard me dikhegi. dbUrl automatically decrypt ho jayega
    return await this.schoolRepo.find({ order: { createdAt: 'DESC' } });
  }

  async getSchoolFeatures(schoolId: string) {
    const school = await this.schoolRepo.findOne({
      where: { id: schoolId },
      relations: ['features'],
    });

    if (!school) {
      throw new NotFoundException('School not found.');
    }

    return {
      success: true,
      message: `Features retrieved for ${school.schoolName}`,
      features: school.features,
    };
  }

  async toggleSchoolStatus(id: string, status: 'active' | 'inactive') {
    // 1. Fetch School with the hidden 'dbUrl' using QueryBuilder
    const school = await this.schoolRepo
      .createQueryBuilder('school')
      .addSelect('school.dbUrl') // Ye line hidden encrypted URL nikal layegi
      .where('school.id = :id', { id })
      .getOne();

    if (!school) throw new NotFoundException('School not found.');

    const isActiveBoolean = status === 'active';

    // ==========================================
    // 2. UPDATE PRINCIPAL STATUS IN TENANT DB
    // ==========================================
    const tenantDataSource = new DataSource({
      type: 'postgres',
      url: school.dbUrl,
      ssl: school.dbUrl.includes('neon.tech') || school.dbUrl.includes('supabase.co') || school.dbUrl.includes('sslmode=require')
        ? { rejectUnauthorized: false }
        : false,
      extra: {
        connectionTimeoutMillis: 10000,
        statement_timeout: 10000,
      },
    });
    try {
      // Common service se School ke database se connect karein

      await tenantDataSource.initialize();

      // School DB ke andar jaakar 'ADMIN' (Principal) ka 'isActive' status change karein
      await tenantDataSource.query(
        `UPDATE users SET "isActive" = $1 WHERE role = 'ADMIN'`,
        [isActiveBoolean],
      );

      // Optional: Agar aap chahte hain ki us school ke teachers/students bhi login na kar payein,
      // toh aap query ko ye kar sakte hain: UPDATE users SET "isActive" = $1
    } catch (error) {
      console.error('Failed to update tenant admin status:', error);
      throw new InternalServerErrorException(
        'Could not update the Principal status in the School Database.',
      );
    }

    // ==========================================
    // 3. UPDATE SCHOOL STATUS IN MASTER DB
    // ==========================================
    school.status = status;
    const updatedSchool = await this.schoolRepo.save(school);

    // Force-logout all connected users of this school via WebSocket
    if (status === 'inactive') {
      this.notificationsGateway.sendToSchool(school.id, 'auth:force_logout', {
        reason: 'This school account has been deactivated by the administrator.',
      });
    }

    // 4. Safely remove dbUrl before sending the response back to UI
    const schoolResponse = { ...updatedSchool };
    delete (schoolResponse as Partial<School>).dbUrl;

    return {
      success: true,
      message: `School and its Admin successfully marked as ${status}.`,
      school: schoolResponse,
    };
  }

  // ==========================================
  // PLATFORM SETTINGS APIs
  // ==========================================

  // async updateSchoolCredentials(
  //   schoolId: string,
  //   dto: { email?: string; password?: string; principalName?: string },
  // ) {
  //   const school = await this.schoolRepo
  //     .createQueryBuilder('school')
  //     .addSelect('school.dbUrl')
  //     .where('school.id = :id', { id: schoolId })
  //     .getOne();

  //   if (!school) throw new NotFoundException('School not found.');

  //   if (!dto.email && !dto.password && !dto.principalName) {
  //     throw new BadRequestException('At least one field (email, password, principalName) is required.');
  //   }

  //   let tenantDataSource;
  //   try {
  //     tenantDataSource = await this.tenantConnectionService.getTenantDataSource(school.email, school.dbUrl);
  //   } catch {
  //     throw new InternalServerErrorException('Could not connect to school database.');
  //   }

  //   // Update admin user in tenant DB
  //   if (dto.email || dto.password) {
  //     const updates: string[] = [];
  //     const values: any[] = [];
  //     let idx = 1;

  //     if (dto.email) {
  //       updates.push(`email = $${idx++}`);
  //       values.push(dto.email);
  //     }
  //     if (dto.password) {
  //       const hashed = await bcrypt.hash(dto.password, 10);
  //       updates.push(`password = $${idx++}`);
  //       values.push(hashed);
  //     }

  //     values.push('ADMIN');
  //     await tenantDataSource.query(
  //       `UPDATE users SET ${updates.join(', ')} WHERE role = $${idx}`,
  //       values,
  //     );
  //   }

  //   // Update master DB school record
  //   if (dto.email) {
  //     const existing = await this.schoolRepo.findOne({ where: { email: dto.email } });
  //     if (existing && existing.id !== schoolId) {
  //       throw new ConflictException('This email is already used by another school.');
  //     }
  //     school.email = dto.email;
  //   }
  //   if (dto.principalName) {
  //     school.principalName = dto.principalName;
  //   }

  //   const updated = await this.schoolRepo.save(school);
  //   const safeSchool = { ...updated } as Partial<School>;
  //   delete safeSchool.dbUrl;

  //   return {
  //     success: true,
  //     message: 'School credentials updated successfully.',
  //     school: safeSchool,
  //   };
  // }

  async getSettings() {
    let settings = await this.settingsRepo.findOne({ where: { id: 1 } });
    if (!settings) {
      // Agar settings table khali hai to default bana do
      settings = this.settingsRepo.create({ id: 1 });
      await this.settingsRepo.save(settings);
    }
    return settings;
  }

  // ==========================================
  // UPDATE SCHOOL CREDENTIALS (Super Admin)
  // ==========================================
  async updateSchoolCredentials(
    schoolId: string,
    dto: { email?: string; password?: string; principalName?: string },
  ) {
    const school = await this.schoolRepo
      .createQueryBuilder('school')
      .addSelect('school.dbUrl')
      .where('school.id = :id', { id: schoolId })
      .getOne();

    if (!school) throw new NotFoundException('School not found.');

    if (!dto.email && !dto.password && !dto.principalName) {
      throw new BadRequestException('At least one field (email, password, principalName) is required.');
    }

    // Connect to tenant DB
    let tenantDataSource;
    try {
      tenantDataSource = await this.tenantConnectionService.getTenantDataSource(school.email, school.dbUrl);
    } catch {
      throw new InternalServerErrorException('Could not connect to school database.');
    }

    // Update admin user in tenant DB
    if (dto.email || dto.password) {
      const updates: string[] = [];
      const values: any[] = [];
      let idx = 1;

      if (dto.email) {
        updates.push(`email = $${idx++}`);
        values.push(dto.email);
      }
      if (dto.password) {
        const hashed = await bcrypt.hash(dto.password, 10);
        updates.push(`password = $${idx++}`);
        values.push(hashed);
      }

      values.push('ADMIN'); // WHERE role = $N
      await tenantDataSource.query(
        `UPDATE users SET ${updates.join(', ')} WHERE role = $${idx}`,
        values,
      );
    }

    // Update master DB school record
    if (dto.email) {
      // Check email uniqueness in master DB
      const existing = await this.schoolRepo.findOne({ where: { email: dto.email } });
      if (existing && existing.id !== schoolId) {
        throw new ConflictException('This email is already used by another school.');
      }
      school.email = dto.email;
    }
    if (dto.principalName) {
      school.principalName = dto.principalName;
    }

    const updated = await this.schoolRepo.save(school);
    const safeSchool = { ...updated } as Partial<School>;
    delete safeSchool.dbUrl;

    return {
      success: true,
      message: 'School credentials updated successfully.',
      school: safeSchool,
    };
  }


  async updateSettings(dto: UpdateSettingsDto) {
    const settings = await this.getSettings();
    Object.assign(settings, dto);

    return await this.settingsRepo.save(settings);
  }

  // ==========================================
  // SUPER ADMIN PROFILE APIs
  // ==========================================

  async getAdminProfile(adminId: string) {
    const admin = await this.adminRepo.findOne({ where: { id: adminId } });
    if (!admin) throw new NotFoundException('Admin profile not found.');
    return admin;
  }

  async updateAdminProfile(adminId: string, dto: UpdateProfileDto) {
    const admin = await this.getAdminProfile(adminId);
    Object.assign(admin, dto);
    return await this.adminRepo.save(admin);
  }

  async assignFeaturesToSchool(schoolId: string, featureCodes: string[]) {
    // 1. Master DB se School dhundo
    const school = await this.schoolRepo.findOne({
      where: { id: schoolId },
      relations: ['features'],
      select: ['id', 'schoolName', 'dbUrl'], // dbUrl zaroori hai Tenant DB se judne ke liye
    });

    if (!school) throw new NotFoundException('School not found.');

    // 2. Master DB me features assign karo
    const featuresToAssign = await this.featureRepo.find({
      where: { code: In(featureCodes) },
    });
    school.features = featuresToAssign;
    await this.schoolRepo.save(school); // Master DB Update ho gaya!

    // ==========================================
    // 3. TENANT DB SYNC (Aapka original aur sahi logic)
    // ==========================================
    let tenantDataSource;
    try {
      // School ke private DB se connect karo
      tenantDataSource = await this.tenantConnectionService.getTenantDataSource(
        school.email, // ya tenantKey jo bhi aap use kar rahe hain
        school.dbUrl,
      );

      await tenantDataSource.query(`
        CREATE TABLE IF NOT EXISTS "tenant_features" (
          "code" character varying NOT NULL,
          "assignedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
          CONSTRAINT "PK_tenant_features" PRIMARY KEY ("code")
        )
      `);

      // Ab safely purane features hata do
      await tenantDataSource.query(`DELETE FROM "tenant_features"`);

      // Naye features insert karo
      if (featureCodes.length > 0) {
        const valuesString = featureCodes
          .map((code) => `('${code}')`)
          .join(', ');

        await tenantDataSource.query(
          `INSERT INTO "tenant_features" ("code") VALUES ${valuesString}`,
        );
      }
    } catch (error) {
      console.error('Tenant DB Sync Error:', error);
      throw new InternalServerErrorException(
        'Master DB updated, but failed to sync with School DB.',
      );
    }

    // ==========================================
    // 4. INSTANT UI MAGIC (Optional WebSockets)
    // ==========================================
    // Agar Socket.io set up hai, toh yahan se ek event emit kar do:
    // this.socketGateway.server.to(`school_${school.id}`).emit('features_updated', featureCodes);

    return {
      success: true,
      message: `${school.schoolName} ke features instant update ho gaye hain!`,
      assignedFeatures: featuresToAssign,
    };
  }
}
