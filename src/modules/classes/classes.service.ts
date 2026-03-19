import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { SchoolClass } from './entities/class.entity';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';

@Injectable()
export class ClassesService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
  ) {}

  // ==========================================
  // CREATE CLASS
  // ==========================================
  async create(user: CurrentUserPayload, dto: CreateClassDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const classRepo = tenantDataSource.getRepository(SchoolClass);

      // Check duplicate class name (case-insensitive check in DB would be better, but this works for basic check)
      const existingClass = await classRepo.findOne({
        where: { className: dto.className },
      });
      if (existingClass)
        throw new ConflictException(`Class '${dto.className}' already exists.`);

      const newClass = classRepo.create(dto);
      const savedClass = await classRepo.save(newClass);

      return {
        success: true,
        message: 'Class created successfully!',
        data: savedClass,
      };
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      console.error('Create Class Error:', error);
      throw new InternalServerErrorException('Failed to create class.');
    }
  }

  // ==========================================
  // GET ALL CLASSES (UI Cards ke liye)
  // ==========================================
  async findAll(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const classRepo = tenantDataSource.getRepository(SchoolClass);

      const classes = await classRepo.find({
        order: { createdAt: 'DESC' }, // Naye classes pehle dikhenge
      });

      // TypeORM simple-array bug fix
      // When seed inserts Postgres array literals like {"A","B"}, TypeORM reads them back
      // as comma-split strings: ['{"A"', '"B"}'] or ['{A', 'B}'] etc.
      const parseSimpleArray = (arr: string[]): string[] => {
        if (!arr || arr.length === 0) return [];

        // Join all elements and check if the whole thing looks like a Postgres array literal
        const joined = arr.join(',');
        if (joined.includes('{') || joined.includes('}')) {
          // Strip all { } " characters and split by comma
          return joined
            .replace(/[{}"]/g, '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
        }

        // Normal simple-array: just clean up any stray quotes
        return arr
          .map((s) => s.replace(/^["']|["']$/g, '').trim())
          .filter((s) => s && s !== '[]' && s !== '""' && s !== "''");
      };

      const cleanClasses = classes.map((c) => ({
        ...c,
        sections: parseSimpleArray(c.sections || []),
        subjects: parseSimpleArray(c.subjects || []),
      }));

      return { success: true, data: cleanClasses };
    } catch (error) {
      console.error('Fetch Classes Error:', error);
      throw new InternalServerErrorException('Failed to fetch classes.');
    }
  }

  // ==========================================
  // UPDATE CLASS
  // ==========================================
  async update(user: CurrentUserPayload, id: string, dto: UpdateClassDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const classRepo = tenantDataSource.getRepository(SchoolClass);

      const existingClass = await classRepo.findOne({ where: { id } });
      if (!existingClass) throw new NotFoundException('Class not found.');

      if (dto.className && dto.className !== existingClass.className) {
        const duplicateCheck = await classRepo.findOne({
          where: { className: dto.className },
        });
        if (duplicateCheck)
          throw new ConflictException(
            `Class '${dto.className}' already exists.`,
          );
      }

      Object.assign(existingClass, dto);
      const updatedClass = await classRepo.save(existingClass);

      return {
        success: true,
        message: 'Class updated successfully!',
        data: updatedClass,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      )
        throw error;
      throw new InternalServerErrorException('Failed to update class.');
    }
  }

  // ==========================================
  // DELETE CLASS
  // ==========================================
  async remove(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const classRepo = tenantDataSource.getRepository(SchoolClass);

      const existingClass = await classRepo.findOne({ where: { id } });
      if (!existingClass) throw new NotFoundException('Class not found.');

      await classRepo.delete(id);
      return { success: true, message: 'Class deleted successfully.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to delete class.');
    }
  }
}
