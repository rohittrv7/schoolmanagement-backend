import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { GetSchedulesQueryDto } from './dto/get-schedules-query.dto';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { Schedule } from './entities/schedule.entity';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';

export interface ScheduleSlot {
  time: string;
  subject: string;
  class: string;
  room: string;
}

export interface DaySchedule {
  day: string;
  slots: ScheduleSlot[];
}

@Injectable()
export class SchedulesService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
  ) {}

  // ==========================================
  // CREATE SCHEDULE (With Clash Checking)
  // ==========================================
  async create(user: CurrentUserPayload, dto: CreateScheduleDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const scheduleRepo = tenantDataSource.getRepository(Schedule);

      // Check 1: Teacher Clash Check
      const teacherClash = await scheduleRepo.findOne({
        where: {
          teacherId: dto.teacherId,
          dayOfWeek: dto.dayOfWeek,
          startTime: dto.startTime,
        },
      });
      if (teacherClash) {
        throw new ConflictException(
          'This teacher already has a class at this time.',
        );
      }

      // Check 2: Room Clash Check
      const roomClash = await scheduleRepo.findOne({
        where: {
          roomNumber: dto.roomNumber,
          dayOfWeek: dto.dayOfWeek,
          startTime: dto.startTime,
        },
      });
      if (roomClash) {
        throw new ConflictException(
          'This room is already booked at this time.',
        );
      }

      const newSchedule = scheduleRepo.create(dto);
      const savedSchedule = await scheduleRepo.save(newSchedule);

      return {
        success: true,
        message: 'Schedule created successfully!',
        data: savedSchedule,
      };
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new InternalServerErrorException('Failed to create schedule.');
    }
  }

  private parseTimeToMinutes(timeStr: string): number {
    if (!timeStr) return 0;

    // Extra spaces hatane ke liye trim() aur regex split use kiya
    const parts = timeStr.trim().split(/\s+/);
    const time = parts[0];
    const modifier = parts[1]; // Ye undefined ho sakta hai

    const [parsedHours, parsedMinutes] = time.split(':').map(Number);
    let hours = parsedHours || 0;
    const minutes = parsedMinutes || 0;

    // Safely modifier ko check kiya (agar nahi hai toh empty string maan lega)
    const safeModifier = modifier ? modifier.toUpperCase() : '';

    if (hours === 12) {
      hours = safeModifier === 'AM' ? 0 : 12;
    } else if (safeModifier === 'PM') {
      hours += 12;
    }

    // Agar DB me 24-hour format (14:00) save hua hai, toh wo bina kisi error ke handle ho jayega
    return hours * 60 + minutes;
  }

  // ==========================================
  // GET TEACHER'S OWN SCHEDULE (Grouped Format)
  // ==========================================
  async getMySchedule(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const scheduleRepo = tenantDataSource.getRepository(Schedule);

      const teacherId = String(user.id);

      const schedules = await scheduleRepo.find({
        where: { teacherId: teacherId, status: 'active' },
      });

      const dayOrder = [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
      ];

      const scheduleMap = new Map<string, ScheduleSlot[]>();

      schedules.forEach((sch) => {
        const day = sch.dayOfWeek;
        if (!scheduleMap.has(day)) {
          scheduleMap.set(day, []);
        }

        const daySlots = scheduleMap.get(day);
        if (daySlots) {
          daySlots.push({
            time: sch.startTime,
            subject: sch.subject,
            class: `${sch.classId}-${sch.section}`,
            room: sch.roomNumber,
          });
        }
      });

      // FIX 4: Explicitly weekSchedule ka type DaySchedule[] bataya
      const weekSchedule: DaySchedule[] = [];

      dayOrder.forEach((day) => {
        const slots = scheduleMap.get(day);

        // FIX 5: Safe check lagaya taaki 'undefined' method par sort call na ho
        if (slots && slots.length > 0) {
          slots.sort(
            (a, b) =>
              this.parseTimeToMinutes(a.time) - this.parseTimeToMinutes(b.time),
          );

          weekSchedule.push({
            day: day,
            slots: slots,
          });
        }
      });

      return {
        success: true,
        data: weekSchedule,
      };
    } catch (error) {
      console.error('Fetch My Schedule Error:', error);
      throw new InternalServerErrorException('Failed to fetch your schedule.');
    }
  }

  // ==========================================
  // GET SCHEDULES (With Filters)
  // ==========================================
  async findAll(user: CurrentUserPayload, queryDto: GetSchedulesQueryDto) {
    try {
      const { teacherId, classId, section, dayOfWeek } = queryDto;
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const scheduleRepo = tenantDataSource.getRepository(Schedule);

      const queryBuilder = scheduleRepo.createQueryBuilder('schedule');

      if (teacherId)
        queryBuilder.andWhere('schedule.teacherId = :teacherId', { teacherId });
      if (classId)
        queryBuilder.andWhere('schedule.classId = :classId', { classId });
      if (section)
        queryBuilder.andWhere('schedule.section = :section', { section });
      if (dayOfWeek)
        queryBuilder.andWhere('schedule.dayOfWeek = :dayOfWeek', { dayOfWeek });

      // Monday to Friday order me lane ke liye custom ordering DB level par ho sakti hai,
      // par simple startTime sort abhi ke liye theek hai.
      queryBuilder.orderBy('schedule.startTime', 'ASC');

      const schedules = await queryBuilder.getMany();

      return {
        success: true,
        data: schedules,
      };
    } catch {
      throw new InternalServerErrorException('Failed to fetch schedules.');
    }
  }

  // UPDATE and DELETE functions
  async remove(user: CurrentUserPayload, id: string) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const scheduleRepo = tenantDataSource.getRepository(Schedule);

      const existing = await scheduleRepo.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Schedule not found.');

      await scheduleRepo.delete(id);
      return { success: true, message: 'Schedule deleted successfully.' };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to delete schedule.');
    }
  }
}
