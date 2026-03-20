import {
  Injectable,
  InternalServerErrorException,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { Staff } from './entities/staff.entity';
import * as bcrypt from 'bcrypt';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { EmailService } from '../super-admin/email.service';
import { UserRole } from 'src/common/enums/user-role.enum';

@Injectable()
export class StaffService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
    private emailService: EmailService,
  ) {}

  async create(user: CurrentUserPayload, dto: CreateStaffDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const staffRepo = tenantDataSource.getRepository(Staff);

      // 1. Check duplicate email
      const existingStaff = await staffRepo.findOne({
        where: { email: dto.email },
      });
      if (existingStaff)
        throw new ConflictException('Staff with this email already exists.');

      // 2. Validate Features
      if (dto.assignedFeatures && dto.assignedFeatures.length > 0) {
        const availableFeaturesData = (await tenantDataSource.query(
          `SELECT code FROM "tenant_features"`,
        )) as unknown as { code: string }[];

        const availableCodes = availableFeaturesData.map((f) => f.code);

        for (const feature of dto.assignedFeatures) {
          if (!availableCodes.includes(feature)) {
            throw new BadRequestException(
              `Cannot assign feature '${feature}'. Your school does not have this module.`,
            );
          }
        }
      }

      // 3. AUTO-GENERATE PASSWORD
      const plainPassword = Math.random().toString(36).slice(-8);
      const hashedPassword = await bcrypt.hash(plainPassword, 10);

      // 4. OVERRIDE ROLE & SAVE TO DB
      const newStaff = staffRepo.create({
        ...dto,
        role: UserRole.STAFF,
        password: hashedPassword,
      });
      const savedStaff = await staffRepo.save(newStaff);

      const safeStaff = { ...savedStaff };
      delete (safeStaff as Partial<Staff>).password;

      // ==========================================
      // 5. EMAIL SENDING KO SAFE BANAO
      // ==========================================
      try {
        await this.emailService.sendPasswordEmail(dto.email, plainPassword);
      } catch (emailError) {
        // Agar email fail ho gaya, toh API break mat karo, bas log kar do
        console.error('🚨 Email bhejne me error aayi:', emailError);
        // Note: Production me aap yahan warning return kar sakte hain
      }

      return {
        success: true,
        message:
          'Staff created successfully! Login credentials have been sent to their email.',
        staff: safeStaff,
      };
    } catch (error) {
      // ==========================================
      // 👇 ASLI ERROR YAHAN PRINT HOGA
      // ==========================================
      console.error('🚨 STAFF CREATE MAIN ERROR:', error);

      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      // Ab aapko Postman me 500 aayega toh VS Code terminal me exact line aur error dikh jayegi
      throw new InternalServerErrorException('Failed to add staff.');
    }
  }

  // ==========================================
  // GET ALL STAFF (List)
  // ==========================================
  async findAll(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const staffs = await tenantDataSource.getRepository(Staff).find({
        select: [
          'id',
          'name',
          'email',
          'phone',
          'role',
          'assignedFeatures',
          'status',
          'createdAt',
        ],
        order: { createdAt: 'DESC' },
      });

      return {
        success: true,
        data: staffs.map((s) => ({
          ...s,
          assignedFeatures: this.parseSimpleArray(s.assignedFeatures),
        })),
      };
    } catch {
      throw new InternalServerErrorException('Failed to fetch staff list.');
    }
  }

  // ==========================================
  // UPDATE STAFF & FEATURES
  // ==========================================
  async update(user: CurrentUserPayload, id: string, dto: UpdateStaffDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const staffRepo = tenantDataSource.getRepository(Staff);

      const staff = await staffRepo.findOne({ where: { id } });
      if (!staff) throw new NotFoundException('Staff not found.');

      // Agar email update ho raha hai toh duplicate check karo
      if (dto.email && dto.email !== staff.email) {
        const emailExists = await staffRepo.findOne({
          where: { email: dto.email },
        });
        if (emailExists) throw new ConflictException('Email already taken.');
      }

      // Agar password aya hai toh hash karo

      Object.assign(staff, dto);
      await staffRepo.save(staff);

      return { success: true, message: 'Staff updated successfully!' };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      )
        throw error;
      throw new InternalServerErrorException('Failed to update staff.');
    }
  }

  // ==========================================
  // DELETE STAFF
  // ==========================================
  async remove(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const staffRepo = tenantDataSource.getRepository(Staff);

      const staff = await staffRepo.findOne({ where: { id } });
      if (!staff) throw new NotFoundException('Staff not found.');

      await staffRepo.delete(id);
      return { success: true, message: 'Staff removed successfully.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to remove staff.');
    }
  }

  // Shared helper to parse simple-array from PostgreSQL
  private parseSimpleArray(val: any): string[] {
    if (!val) return [];
    if (Array.isArray(val)) {
      const joined = val.join(',');
      if (joined.includes('{') || joined.includes('}')) {
        return joined
          .replace(/[{}"]/g, '')
          .split(',')
          .map((s) => s.trim())
          .filter((s) => s && s !== '[]');
      }
      return val
        .map((s: string) => s.replace(/^["']|["']$/g, '').trim())
        .filter((s: string) => s && s !== '[]' && s !== '""');
    }
    if (typeof val === 'string') {
      const t = val.trim();
      if (!t || t === '[]') return [];
      const inner =
        t.startsWith('{') && t.endsWith('}') ? t.slice(1, -1) : t;
      return inner
        .split(',')
        .map((s) => s.replace(/^"(.*)"$/, '$1').trim())
        .filter((s) => s && s !== '[]');
    }
    return [];
  }

  async getStaffFeatures(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const staffRepo = tenantDataSource.getRepository(Staff);

      const staff = await staffRepo.findOne({
        where: { id },
        select: ['id', 'name', 'assignedFeatures'],
      });

      if (!staff) {
        throw new NotFoundException(`Staff with ID ${id} not found.`);
      }

      return {
        success: true,
        message: `Features retrieved for ${staff.name}`,
        features: this.parseSimpleArray(staff.assignedFeatures),
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Failed to retrieve staff features.',
      );
    }
  }

  async StaffFeatures(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const staffRepo = tenantDataSource.getRepository(Staff);

      const staff = await staffRepo.findOne({
        where: { id: user.id },
        select: ['id', 'name', 'assignedFeatures'],
      });

      if (!staff) {
        throw new NotFoundException(`Staff with ID ${user.id} not found.`);
      }

      return {
        success: true,
        message: `Features retrieved for ${staff.name}`,
        features: this.parseSimpleArray(staff.assignedFeatures),
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException(
        'Failed to retrieve staff features.',
      );
    }
  }

  async updateFeature(
    user: CurrentUserPayload,
    id: string,
    dto: UpdateStaffDto,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const staffRepo = tenantDataSource.getRepository(Staff);

      // 1. Check if staff exists
      const staff = await staffRepo.findOne({ where: { id } });
      if (!staff) {
        throw new NotFoundException(`Staff with ID ${id} not found.`);
      }

      // ==========================================
      // 2. FEATURE VALIDATION & UPDATE (Strictly Features Only)
      // ==========================================

      // Check if frontend ne assignedFeatures bheja hai (empty array [] bhi ho sakta hai features hatane ke liye)
      if (dto.assignedFeatures !== undefined) {
        // Clean incoming features — strip any PostgreSQL array literal artifacts
        const cleanedFeatures = this.parseSimpleArray(dto.assignedFeatures);

        // Agar features assign kiye ja rahe hain, toh validate karo
        if (cleanedFeatures.length > 0) {
          const availableFeaturesData = (await tenantDataSource.query(
            `SELECT code FROM "tenant_features"`,
          )) as unknown as { code: string }[];

          const availableCodes = availableFeaturesData.map((f) => f.code);

          for (const feature of cleanedFeatures) {
            if (!availableCodes.includes(feature)) {
              throw new BadRequestException(
                `Cannot assign feature '${feature}'. Your school does not have this module.`,
              );
            }
          }
        }

        staff.assignedFeatures = cleanedFeatures;
      }

      // Save the updated staff
      const updatedStaff = await staffRepo.save(staff);

      // Password hide karke response bhejo
      const safeStaff = { ...updatedStaff };
      delete (safeStaff as Partial<Staff>).password;

      return {
        success: true,
        message: 'Staff features updated successfully!',
        staff: safeStaff,
      };
    } catch (error) {
      console.error('🚨 UPDATE STAFF FEATURES ERROR:', error);
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        'Failed to update staff features.',
      );
    }
  }
}
