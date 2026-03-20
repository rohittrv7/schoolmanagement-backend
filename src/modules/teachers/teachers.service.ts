import {
  Injectable,
  ConflictException,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  CreateTeacherDto,
  GetTeachersQueryDto,
} from './dto/create-teacher.dto';
import { UpdateTeacherDto } from './dto/update-teacher.dto';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { Teacher } from './entities/teacher.entity';
import * as bcrypt from 'bcrypt';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { EmailService } from '../super-admin/email.service';

@Injectable()
export class TeachersService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
    private emailService: EmailService,
  ) {}

  // ==========================================
  // DROPDOWN — id, name, assignments
  // ==========================================
  async getTeachersDropdown(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const teacherRepo = tenantDataSource.getRepository(Teacher);

      const teachers = await teacherRepo.find({
        select: ['id', 'name', 'assignments'],
        where: { status: 'active' },
        order: { name: 'ASC' },
      });

      return {
        success: true,
        data: teachers.map((t) => ({
          id: t.id,
          name: t.name,
          assignments: t.assignments || [],
        })),
      };
    } catch (error) {
      console.error('Fetch Teachers Dropdown Error:', error);
      throw new InternalServerErrorException('Failed to fetch teachers list.');
    }
  }

  // ==========================================
  // CREATE TEACHER
  // ==========================================
  async create(user: CurrentUserPayload, dto: CreateTeacherDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const teacherRepo = tenantDataSource.getRepository(Teacher);

      const existingTeacher = await teacherRepo.findOne({
        where: { email: dto.email },
      });
      if (existingTeacher)
        throw new ConflictException('Teacher with this email already exists.');

      const plainPassword = Math.random().toString(36).slice(-8);
      const hashedPassword = await bcrypt.hash(plainPassword, 10);

      const newTeacher = teacherRepo.create({
        name: dto.name,
        email: dto.email,
        phone: dto.phone,
        password: hashedPassword,
        assignments: dto.assignments || [],
      });
      const savedTeacher = await teacherRepo.save(newTeacher);

      try {
        await this.emailService.sendPasswordEmail(dto.email, plainPassword);
        console.log(`[Email Mock] Sent to ${dto.email}, Pass: ${plainPassword}`);
      } catch (emailError) {
        console.error('Email failed to send:', emailError);
      }

      const safeTeacher = { ...savedTeacher };
      delete (safeTeacher as Partial<Teacher>).password;

      return {
        success: true,
        message: 'Teacher added successfully!',
        teacher: safeTeacher,
      };
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new InternalServerErrorException('Failed to add teacher.');
    }
  }

  // ==========================================
  // GET ALL TEACHERS
  // ==========================================
  async findAll(user: CurrentUserPayload, queryDto: GetTeachersQueryDto) {
    try {
      const { search, page = 1, limit = 10 } = queryDto;

      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const teacherRepo = tenantDataSource.getRepository(Teacher);

      const qb = teacherRepo.createQueryBuilder('t');

      if (search) {
        qb.where('(t.name ILIKE :s OR t.email ILIKE :s)', {
          s: `%${search}%`,
        });
      }

      qb.orderBy('t.createdAt', 'DESC')
        .skip((page - 1) * limit)
        .take(limit);

      const [teachers, total] = await qb.getManyAndCount();

      const safeTeachers = teachers.map((t) => {
        const obj: any = { ...t };
        delete obj.password;
        return obj;
      });

      return {
        success: true,
        data: safeTeachers,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      console.error('Fetch Teachers Error:', error);
      throw new InternalServerErrorException('Failed to fetch teachers.');
    }
  }

  // ==========================================
  // UPDATE TEACHER
  // ==========================================
  async update(user: CurrentUserPayload, id: string, dto: UpdateTeacherDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const teacherRepo = tenantDataSource.getRepository(Teacher);

      const teacher = await teacherRepo.findOne({ where: { id } });
      if (!teacher) throw new NotFoundException('Teacher not found.');

      if (dto.email && dto.email !== teacher.email) {
        const emailExists = await teacherRepo.findOne({
          where: { email: dto.email },
        });
        if (emailExists) throw new ConflictException('Email already taken.');
      }

      // Update only known fields
      if (dto.name !== undefined) teacher.name = dto.name;
      if (dto.email !== undefined) teacher.email = dto.email;
      if ((dto as any).phone !== undefined) teacher.phone = (dto as any).phone;
      if ((dto as any).assignments !== undefined)
        teacher.assignments = (dto as any).assignments;

      const updatedTeacher = await teacherRepo.save(teacher);

      const safeTeacher = { ...updatedTeacher };
      delete (safeTeacher as Partial<Teacher>).password;

      return {
        success: true,
        message: 'Teacher updated successfully!',
        teacher: safeTeacher,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      )
        throw error;
      throw new InternalServerErrorException('Failed to update teacher.');
    }
  }

  // ==========================================
  // DELETE TEACHER
  // ==========================================
  async remove(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const teacherRepo = tenantDataSource.getRepository(Teacher);

      const teacher = await teacherRepo.findOne({ where: { id } });
      if (!teacher) throw new NotFoundException('Teacher not found.');

      await teacherRepo.delete(id);
      return { success: true, message: 'Teacher removed successfully.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to remove teacher.');
    }
  }
}
