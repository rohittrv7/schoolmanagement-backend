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

  async getTeachersDropdown(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const teacherRepo = tenantDataSource.getRepository(Teacher);

      // Sirf ID aur Name nikalenge taaki API super fast ho
      const teachers = await teacherRepo.find({
        select: ['id', 'name'],
        where: { status: 'active' },
        order: { name: 'ASC' },
      });

      return {
        success: true,
        data: teachers,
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
        ...dto,
        password: hashedPassword,
      });
      const savedTeacher = await teacherRepo.save(newTeacher);

      try {
        await this.emailService.sendPasswordEmail(dto.email, plainPassword);
        console.log(
          `[Email Mock] Sent to ${dto.email}, Pass: ${plainPassword}`,
        );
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
      const queryBuilder = teacherRepo.createQueryBuilder('teacher');

      // 👇 NAYA: 'teacher.sections' ko select me add kiya
      queryBuilder.select([
        'teacher.id',
        'teacher.name',
        'teacher.email',
        'teacher.phone',
        'teacher.subjects',
        'teacher.classes',
        'teacher.sections',
        'teacher.status',
        'teacher.createdAt',
      ]);

      // 👇 NAYA: 'teacher.sections' se bhi search ho sakega
      if (search) {
        queryBuilder.andWhere(
          '(teacher.name ILIKE :search OR teacher.email ILIKE :search OR teacher.subjects ILIKE :search OR teacher.classes ILIKE :search OR teacher.sections ILIKE :search)',
          { search: `%${search}%` },
        );
      }

      const skip = (page - 1) * limit;
      queryBuilder.orderBy('teacher.createdAt', 'DESC').skip(skip).take(limit);

      const [teachers, total] = await queryBuilder.getManyAndCount();

      // 👇 NAYA: sections array ko bhi clean kiya
      const cleanTeachers = teachers.map((t) => ({
        ...t,
        subjects:
          t.subjects?.filter(
            (s) => s && s.trim() !== '' && s !== '[]' && s !== '""',
          ) || [],
        classes:
          t.classes?.filter(
            (c) => c && c.trim() !== '' && c !== '[]' && c !== '""',
          ) || [],
        sections:
          t.sections?.filter(
            (sec) => sec && sec.trim() !== '' && sec !== '[]' && sec !== '""',
          ) || [],
      }));

      return {
        success: true,
        data: cleanTeachers,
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

      Object.assign(teacher, dto);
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
