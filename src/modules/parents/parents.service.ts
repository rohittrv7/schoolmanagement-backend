import {
  Injectable,
  InternalServerErrorException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { CreateParentDto } from './dto/create-parent.dto';
import { UpdateParentDto } from './dto/update-parent.dto';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { Parent } from './entities/parent.entity';
import { ParentStudent } from './entities/parent-student.entity';
import { Student } from '../students/entities/student.entity';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';

@Injectable()
export class ParentsService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
  ) {}

  async create(user: CurrentUserPayload, dto: CreateParentDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      const parentRepo = tenantDataSource.getRepository(Parent);

      // Check duplicate email
      const existingEmail = await parentRepo.findOne({
        where: { email: dto.email },
      });
      if (existingEmail) {
        throw new ConflictException('Parent with this email already exists.');
      }

      // Hash password before storage (Requirement 2.10)
      const hashedPassword = await bcrypt.hash(dto.password, 10);

      // Create and save parent
      const newParent = parentRepo.create({
        ...dto,
        password: hashedPassword,
      });
      const savedParent = await parentRepo.save(newParent);

      // Remove password from response
      const safeParent: Partial<Parent> = { ...savedParent };
      delete safeParent.password;

      return {
        success: true,
        message: 'Parent account created successfully!',
        parent: safeParent,
      };
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      console.error('Create Parent Error:', error);
      throw new InternalServerErrorException(
        'Failed to create parent account.',
      );
    }
  }

  async findAll(user: CurrentUserPayload, page = 1, limit = 10) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const parentRepo = tenantDataSource.getRepository(Parent);

      const skip = (page - 1) * limit;

      const [parents, total] = await parentRepo.findAndCount({
        skip,
        take: limit,
        order: { createdAt: 'DESC' },
        select: ['id', 'name', 'email', 'phone', 'status', 'createdAt', 'updatedAt'],
      });

      return {
        success: true,
        message: 'Parents fetched successfully',
        data: parents,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      };
    } catch (error) {
      console.error('Fetch Parents Error:', error);
      throw new InternalServerErrorException('Failed to fetch parents data.');
    }
  }

  async findOne(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const parentRepo = tenantDataSource.getRepository(Parent);

      const parent = await parentRepo.findOne({
        where: { id },
        relations: ['parentStudents', 'parentStudents.student'],
        select: ['id', 'name', 'email', 'phone', 'status', 'createdAt', 'updatedAt'],
      });

      if (!parent) {
        throw new NotFoundException(`Parent with ID ${id} not found.`);
      }

      return {
        success: true,
        message: 'Parent fetched successfully',
        parent,
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error('Fetch Parent Error:', error);
      throw new InternalServerErrorException('Failed to fetch parent data.');
    }
  }

  async update(
    user: CurrentUserPayload,
    id: string,
    updateDto: UpdateParentDto,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const parentRepo = tenantDataSource.getRepository(Parent);

      // Check if parent exists
      const parent = await parentRepo.findOne({ where: { id } });
      if (!parent) {
        throw new NotFoundException(`Parent with ID ${id} not found.`);
      }

      // Check email uniqueness if email is being updated
      if (updateDto.email && updateDto.email !== parent.email) {
        const existingEmail = await parentRepo.findOne({
          where: { email: updateDto.email },
        });
        if (existingEmail) {
          throw new ConflictException('Email already in use by another parent.');
        }
      }

      // Hash password if it's being updated
      if (updateDto.password) {
        updateDto.password = await bcrypt.hash(updateDto.password, 10);
      }

      // Merge changes
      Object.assign(parent, updateDto);

      // Save to database
      const updatedParent = await parentRepo.save(parent);

      // Remove password from response
      const safeParent: Partial<Parent> = { ...updatedParent };
      delete safeParent.password;

      return {
        success: true,
        message: 'Parent updated successfully!',
        parent: safeParent,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error('Update Parent Error:', error);
      throw new InternalServerErrorException(
        'Failed to update parent details.',
      );
    }
  }

  async remove(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const parentRepo = tenantDataSource.getRepository(Parent);

      // Check if parent exists
      const parent = await parentRepo.findOne({ where: { id } });
      if (!parent) {
        throw new NotFoundException(`Parent with ID ${id} not found.`);
      }

      // Delete parent (CASCADE will handle parent_students records)
      await parentRepo.delete(id);

      return {
        success: true,
        message: 'Parent deleted successfully!',
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error('Delete Parent Error:', error);
      throw new InternalServerErrorException('Failed to delete the parent.');
    }
  }

  async linkStudent(
    user: CurrentUserPayload,
    parentId: string,
    studentId: string,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const parentRepo = tenantDataSource.getRepository(Parent);
      const studentRepo = tenantDataSource.getRepository(Student);
      const parentStudentRepo = tenantDataSource.getRepository(ParentStudent);

      // Verify parent exists
      const parent = await parentRepo.findOne({ where: { id: parentId } });
      if (!parent) {
        throw new NotFoundException(`Parent with ID ${parentId} not found.`);
      }

      // Verify student exists
      const student = await studentRepo.findOne({ where: { id: studentId } });
      if (!student) {
        throw new NotFoundException(`Student with ID ${studentId} not found.`);
      }

      // Check if already linked
      const existingLink = await parentStudentRepo.findOne({
        where: { parentId, studentId },
      });
      if (existingLink) {
        throw new ConflictException('Student is already linked to this parent.');
      }

      // Create link
      const parentStudent = parentStudentRepo.create({
        parentId,
        studentId,
      });
      await parentStudentRepo.save(parentStudent);

      return {
        success: true,
        message: 'Student linked to parent successfully!',
        link: {
          parentId,
          studentId,
          studentName: student.name,
          linkedAt: parentStudent.linkedAt,
        },
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      console.error('Link Student Error:', error);
      throw new InternalServerErrorException('Failed to link student to parent.');
    }
  }

  async unlinkStudent(
    user: CurrentUserPayload,
    parentId: string,
    studentId: string,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const parentStudentRepo = tenantDataSource.getRepository(ParentStudent);

      // Find the link
      const link = await parentStudentRepo.findOne({
        where: { parentId, studentId },
      });
      if (!link) {
        throw new NotFoundException('Student link not found for this parent.');
      }

      // Remove link
      await parentStudentRepo.delete(link.id);

      return {
        success: true,
        message: 'Student unlinked from parent successfully!',
      };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      console.error('Unlink Student Error:', error);
      throw new InternalServerErrorException(
        'Failed to unlink student from parent.',
      );
    }
  }
}
