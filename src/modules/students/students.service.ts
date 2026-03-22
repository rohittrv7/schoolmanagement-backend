import {
  Injectable,
  InternalServerErrorException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { CreateStudentDto } from './dto/create-student.dto';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { Student } from './entities/student.entity';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { GetStudentsQueryDto } from './dto/get-students-query.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { EmailService } from '../super-admin/email.service';
import { JwtService } from '@nestjs/jwt';
import { EncryptionTransformer } from 'src/core/database/encryption.transformer';
import { NotificationsGateway } from '../notifications/notifications.gateway';

@Injectable()
export class StudentsService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
    private emailService: EmailService,
    private jwtService: JwtService,
    private readonly notificationsGateway: NotificationsGateway,
  ) {}

  async create(user: CurrentUserPayload, dto: CreateStudentDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const studentRepo = tenantDataSource.getRepository(Student);

      // 1. Check duplicate Email (Login conflict roknne ke liye)
      const existingEmail = await studentRepo.findOne({
        where: { email: dto.email },
      });
      if (existingEmail) {
        throw new ConflictException('Student with this email already exists.');
      }

      // 2. Check duplicate Roll No in the same class
      const existingStudent = await studentRepo.findOne({
        where: { rollNo: dto.rollNo, classId: dto.classId },
      });
      if (existingStudent) {
        throw new ConflictException(
          `Student with Roll No ${dto.rollNo} already exists in Class ${dto.classId}.`,
        );
      }

      // ==========================================
      // 3. GENERATE PASSWORD & HASH IT
      // ==========================================
      const plainPassword = Math.random().toString(36).slice(-8);
      const hashedPassword = await bcrypt.hash(plainPassword, 10);

      // 4. Create and Save Student
      const newStudent = studentRepo.create({
        ...dto,
        password: hashedPassword,
      });
      const savedStudent = await studentRepo.save(newStudent);

      // ==========================================
      // 5. SEND EMAIL SAFELY
      // ==========================================
      try {
        await this.emailService.sendPasswordEmail(dto.email, plainPassword);
        console.log(
          `[Development Mock] Email sent to ${dto.email} with password: ${plainPassword}`,
        );
      } catch (emailError) {
        console.error('🚨 Email bhejne me error aayi:', emailError);
        // Email fail hone par bhi student add ho jayega
      }

      // ==========================================
      // 6. STRICT-MODE SAFE RETURN (Password Hide Karein)
      // ==========================================
      const safeStudent: Partial<Student> = { ...savedStudent };
      delete safeStudent.password;

      return {
        success: true,
        message: 'Student added successfully! Login credentials sent to email.',
        student: safeStudent,
      };
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      console.error('Add Student Error:', error);
      throw new InternalServerErrorException(
        'Failed to add student to the database.',
      );
    }
  }

  async findAll(user: CurrentUserPayload, queryDto: GetStudentsQueryDto) {
    try {
      const { search, classId, section, page = 1, limit = 10 } = queryDto;

      // 1. Tenant DB se connect karein
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const studentRepo = tenantDataSource.getRepository(Student);

      // 2. QueryBuilder start karein
      const queryBuilder = studentRepo.createQueryBuilder('student');

      // 3. Filters apply karein (Agar classId ya section aaya hai)
      if (classId) {
        queryBuilder.andWhere('student.classId = :classId', { classId });
      }

      if (section) {
        queryBuilder.andWhere('student.section = :section', { section });
      }

      // 4. Search apply karein (Name ya Roll No par)
      if (search) {
        queryBuilder.andWhere(
          '(student.name ILIKE :search OR student.rollNo ILIKE :search)',
          { search: `%${search}%` }, // % is for wildcard search
        );
      }

      // Naye students pehle dikhane ke liye sort karein
      queryBuilder.orderBy('student.createdAt', 'DESC');

      // 5. Pagination apply karein
      const skip = (page - 1) * limit;
      queryBuilder.skip(skip).take(limit);

      // 6. Data aur Total count ek sath nikalein (getManyAndCount bohot optimized hai)
      const [students, total] = await queryBuilder.getManyAndCount();

      // 7. Response return karein
      return {
        success: true,
        message: 'Students fetched successfully',
        data: students,
        meta: {
          total, // Total students jo conditions match kar rahe hain
          page, // Current page
          limit, // Items per page
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      console.error('Fetch Students Error:', error);
      throw new InternalServerErrorException('Failed to fetch students data.');
    }
  }

  async update(
    user: CurrentUserPayload,
    id: string,
    updateDto: UpdateStudentDto,
  ) {
    try {
      // 1. Tenant DB se connect karein
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const studentRepo = tenantDataSource.getRepository(Student);

      // 2. Pehle check karein ki wo student exist karta bhi hai ya nahi
      const student = await studentRepo.findOne({ where: { id } });
      if (!student) {
        throw new NotFoundException(`Student with ID ${id} not found.`);
      }

      // 3. Agar Roll No ya Class update ho raha hai, toh Duplicate Check lagayein
      if (updateDto.rollNo || updateDto.classId) {
        const checkRollNo = updateDto.rollNo || student.rollNo;
        const checkClassId = updateDto.classId || student.classId;

        const existingStudent = await studentRepo.findOne({
          where: { rollNo: checkRollNo, classId: checkClassId },
        });

        // Agar existing student mil gaya aur wo 'ye' student nahi hai, matlab conflict hai
        if (existingStudent && existingStudent.id !== id) {
          throw new ConflictException(
            `Roll No ${checkRollNo} already exists in Class ${checkClassId}.`,
          );
        }
      }

      // 4. Purane object me naye changes merge karein
      Object.assign(student, updateDto);

      // 5. Database me save karein
      const updatedStudent = await studentRepo.save(student);

      return {
        success: true,
        message: 'Student updated successfully!',
        student: updatedStudent,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error('Update Student Error:', error);
      throw new InternalServerErrorException(
        'Failed to update student details.',
      );
    }
  }

  async remove(user: CurrentUserPayload, id: string) {
    try {
      // 1. Tenant DB se connect karein
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const studentRepo = tenantDataSource.getRepository(Student);

      // 2. Pehle check karein ki baccha DB me hai bhi ya nahi
      const student = await studentRepo.findOne({ where: { id } });
      if (!student) {
        throw new NotFoundException(`Student with ID ${id} not found.`);
      }

      // 3. Database se student ko delete karein (Hard Delete)
      await studentRepo.delete(id);

      // Note: Agar Soft Delete karna ho, toh in 2 lines ka use karein:
      // student.status = 'deleted';
      // await studentRepo.save(student);

      return {
        success: true,
        message: 'Student deleted successfully!',
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      console.error('Delete Student Error:', error);
      throw new InternalServerErrorException('Failed to delete the student.');
    }
  }

  // ==========================================
  // MULTI-ACCOUNT SYSTEM (WhatsApp-Style)
  // ==========================================

  async linkAccount(
    user: CurrentUserPayload,
    studentId: string,
    email: string,
    password: string,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const studentRepo = tenantDataSource.getRepository(Student);

      // 1. Get the primary student (who is linking)
      const primaryStudent = await studentRepo.findOne({
        where: { id: studentId },
      });
      if (!primaryStudent) {
        throw new NotFoundException('Primary student not found');
      }

      // 2. Verify the sibling account with credentials
      const siblingStudent = await studentRepo.findOne({
        where: { email },
      });
      if (!siblingStudent) {
        throw new NotFoundException('Sibling account not found');
      }

      // 3. Validate password
      const isPasswordValid = await bcrypt.compare(
        password,
        siblingStudent.password,
      );
      if (!isPasswordValid) {
        throw new ConflictException('Invalid credentials for sibling account');
      }

      // 4. Check if already linked
      const linkedAccounts = primaryStudent.linkedAccounts || [];
      const alreadyLinked = linkedAccounts.some(
        (acc) => acc.studentId === siblingStudent.id,
      );
      if (alreadyLinked) {
        throw new ConflictException('Account already linked');
      }

      // 5. Check linking limit (max 5 accounts)
      if (linkedAccounts.length >= 5) {
        throw new ConflictException(
          'Maximum 5 accounts can be linked to one account',
        );
      }

      // 6. Add sibling to primary's linked accounts (A → B)
      linkedAccounts.push({
        studentId: siblingStudent.id,
        name: siblingStudent.name,
        className: siblingStudent.classId,
        section: siblingStudent.section || '',
        rollNo: siblingStudent.rollNo,
        addedAt: new Date(),
      });
      primaryStudent.linkedAccounts = linkedAccounts;
      await studentRepo.save(primaryStudent);

      // 7. Also add primary to sibling's linked accounts (B → A) — bidirectional
      const siblingLinkedAccounts = siblingStudent.linkedAccounts || [];
      const alreadyLinkedBack = siblingLinkedAccounts.some(
        (acc) => acc.studentId === primaryStudent.id,
      );
      if (!alreadyLinkedBack) {
        siblingLinkedAccounts.push({
          studentId: primaryStudent.id,
          name: primaryStudent.name,
          className: primaryStudent.classId,
          section: primaryStudent.section || '',
          rollNo: primaryStudent.rollNo,
          addedAt: new Date(),
        });
        siblingStudent.linkedAccounts = siblingLinkedAccounts;
        await studentRepo.save(siblingStudent);
      }

      return {
        success: true,
        message: 'Account linked successfully',
        linkedAccount: {
          studentId: siblingStudent.id,
          name: siblingStudent.name,
          className: siblingStudent.classId,
          section: siblingStudent.section,
          rollNo: siblingStudent.rollNo,
        },
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error('Link Account Error:', error);
      throw new InternalServerErrorException('Failed to link account');
    }
  }

  async unlinkAccount(
    user: CurrentUserPayload,
    studentId: string,
    linkedStudentId: string,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const studentRepo = tenantDataSource.getRepository(Student);

      // 1. Get the primary student
      const primaryStudent = await studentRepo.findOne({
        where: { id: studentId },
      });
      if (!primaryStudent) {
        throw new NotFoundException('Student not found');
      }

      // 2. Remove from linked accounts
      const linkedAccounts = primaryStudent.linkedAccounts || [];
      const filteredAccounts = linkedAccounts.filter(
        (acc) => acc.studentId !== linkedStudentId,
      );

      if (filteredAccounts.length === linkedAccounts.length) {
        throw new NotFoundException('Linked account not found');
      }

      primaryStudent.linkedAccounts = filteredAccounts;
      await studentRepo.save(primaryStudent);

      return {
        success: true,
        message: 'Account unlinked successfully',
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      console.error('Unlink Account Error:', error);
      throw new InternalServerErrorException('Failed to unlink account');
    }
  }

  async getLinkedAccounts(user: CurrentUserPayload, studentId: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const studentRepo = tenantDataSource.getRepository(Student);

      const student = await studentRepo
        .createQueryBuilder('student')
        .select(['student.id', 'student.linkedAccounts'])
        .where('student.id = :id', { id: studentId })
        .getOne();
      if (!student) {
        throw new NotFoundException('Student not found');
      }

      return {
        success: true,
        linkedAccounts: student.linkedAccounts || [],
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      console.error('Get Linked Accounts Error:', error);
      throw new InternalServerErrorException('Failed to get linked accounts');
    }
  }

  async switchAccount(
    user: CurrentUserPayload,
    currentStudentId: string,
    targetStudentId: string,
  ) {
    try {
      console.log(`[Students] switchAccount → tenant: ${user.email}, from: ${currentStudentId}, to: ${targetStudentId}, dbUrl present: ${!!user.dbUrl}`);
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const studentRepo = tenantDataSource.getRepository(Student);

      // 1. Get current student
      const currentStudent = await studentRepo.findOne({
        where: { id: currentStudentId },
      });
      if (!currentStudent) {
        throw new NotFoundException('Current student not found');
      }

      // 2. Verify target student exists and is linked (check both directions)
      const targetStudent = await studentRepo.findOne({
        where: { id: targetStudentId },
      });
      if (!targetStudent) {
        throw new NotFoundException('Target student not found');
      }

      // Check bidirectionally: A→B or B→A link must exist
      const currentLinked = (currentStudent.linkedAccounts || []).some(
        (acc) => acc.studentId === targetStudentId,
      );
      const targetLinked = (targetStudent.linkedAccounts || []).some(
        (acc) => acc.studentId === currentStudentId,
      );

      if (!currentLinked && !targetLinked) {
        throw new ConflictException(
          'Target account is not linked to current account',
        );
      }

      // If link only exists one-way, fix it now (self-healing)
      if (!currentLinked) {
        const accounts = currentStudent.linkedAccounts || [];
        accounts.push({
          studentId: targetStudent.id,
          name: targetStudent.name,
          className: targetStudent.classId,
          section: targetStudent.section || '',
          rollNo: targetStudent.rollNo,
          addedAt: new Date(),
        });
        currentStudent.linkedAccounts = accounts;
        await studentRepo.save(currentStudent);
      }
      if (!targetLinked) {
        const accounts = targetStudent.linkedAccounts || [];
        accounts.push({
          studentId: currentStudent.id,
          name: currentStudent.name,
          className: currentStudent.classId,
          section: currentStudent.section || '',
          rollNo: currentStudent.rollNo,
          addedAt: new Date(),
        });
        targetStudent.linkedAccounts = accounts;
        await studentRepo.save(targetStudent);
      }

      // 4. Issue a NEW JWT token for the target student
      // Re-encrypt the same dbUrl (it's the same school DB)
      const transformer = new EncryptionTransformer();
      const encryptedDbUrl = transformer.to(user.dbUrl);

      const payload = {
        sub: targetStudent.id,
        email: targetStudent.email,
        role: 'STUDENT',
        schoolId: user.schoolId,
        tenantKey: encryptedDbUrl,
      };

      const newToken = this.jwtService.sign(payload);

      // 5. Return safe student data + new token
      const safeStudent: Partial<Student> & { role: string } = {
        ...targetStudent,
        role: 'STUDENT',  // Entity me role field nahi hai, explicitly add karo
      };
      delete safeStudent.password;

      // 6. Notify the original student's other tabs/devices that a switch happened
      // So they can update their UI (remove the switched account from their list)
      this.notificationsGateway.sendToStudent(currentStudentId, 'account:switched_away', {
        switchedToId: targetStudentId,
        switchedToName: targetStudent.name,
        message: `Switched to ${targetStudent.name}'s account`,
      });

      return {
        success: true,
        message: 'Account switched successfully',
        accessToken: newToken,
        student: safeStudent,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error(`[Students] switchAccount FAILED → tenant: ${user.email}, from: ${currentStudentId}, to: ${targetStudentId}`, error?.message ?? error);
      throw new InternalServerErrorException('Failed to switch account');
    }
  }
}
