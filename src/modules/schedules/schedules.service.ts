import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { GetSchedulesQueryDto } from './dto/get-schedules-query.dto';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { Schedule } from './entities/schedule.entity';
import { Teacher } from '../teachers/entities/teacher.entity';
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

      // Check 1: Teacher overlap — any existing slot on same day that overlaps new time range
      // Overlap condition: existing.startTime < dto.endTime AND existing.endTime > dto.startTime
      const teacherClash = await scheduleRepo
        .createQueryBuilder('s')
        .where('s.teacherId = :teacherId', { teacherId: dto.teacherId })
        .andWhere('s.dayOfWeek = :day', { day: dto.dayOfWeek })
        .andWhere('s.startTime < :endTime', { endTime: dto.endTime })
        .andWhere('s.endTime > :startTime', { startTime: dto.startTime })
        .getOne();

      if (teacherClash) {
        throw new ConflictException(
          `This teacher already has a class from ${teacherClash.startTime} to ${teacherClash.endTime} on ${dto.dayOfWeek}.`,
        );
      }

      // Check 2: Room overlap — same room, same day, overlapping time
      const roomClash = await scheduleRepo
        .createQueryBuilder('s')
        .where('s.roomNumber = :room', { room: dto.roomNumber })
        .andWhere('s.dayOfWeek = :day', { day: dto.dayOfWeek })
        .andWhere('s.startTime < :endTime', { endTime: dto.endTime })
        .andWhere('s.endTime > :startTime', { startTime: dto.startTime })
        .getOne();

      if (roomClash) {
        throw new ConflictException(
          `Room ${dto.roomNumber} is already booked from ${roomClash.startTime} to ${roomClash.endTime} on ${dto.dayOfWeek}.`,
        );
      }

      // Check 3: Max 2 distinct class+section combinations per teacher for canMarkAttendance=true
      if (dto.canMarkAttendance) {
        const existingAttendanceSlots: { classId: string; section: string }[] =
          await scheduleRepo
            .createQueryBuilder('s')
            .select(['s.classId', 's.section'])
            .where('s.teacherId = :teacherId', { teacherId: dto.teacherId })
            .andWhere('s."canMarkAttendance" = true')
            .getMany();

        const distinctCombinations = new Set(
          existingAttendanceSlots.map((s) => `${s.classId}|${s.section}`),
        );
        const newCombo = `${dto.classId}|${dto.section}`;

        // Only count if this is a NEW combination (not already assigned)
        if (!distinctCombinations.has(newCombo) && distinctCombinations.size >= 2) {
          throw new BadRequestException(
            `This teacher already has attendance marking enabled for ${distinctCombinations.size} class-section combinations. Maximum allowed is 2.`,
          );
        }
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
      if (error instanceof BadRequestException) throw error;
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
      const teacherRepo = tenantDataSource.getRepository(Teacher);

      const queryBuilder = scheduleRepo.createQueryBuilder('schedule');

      if (teacherId)
        queryBuilder.andWhere('schedule.teacherId = :teacherId', { teacherId });
      if (classId)
        queryBuilder.andWhere('schedule.classId = :classId', { classId });
      if (section)
        queryBuilder.andWhere('schedule.section = :section', { section });
      if (dayOfWeek)
        queryBuilder.andWhere('schedule.dayOfWeek = :dayOfWeek', { dayOfWeek });

      queryBuilder.orderBy('schedule.startTime', 'ASC');

      const schedules = await queryBuilder.getMany();

      // Enrich with teacher names — sirf ek query mein sab teachers fetch karo
      const teacherIds = [...new Set(schedules.map((s) => s.teacherId).filter(Boolean))];
      const teachers = teacherIds.length > 0
        ? await teacherRepo
            .createQueryBuilder('t')
            .select(['t.id', 't.name'])
            .where('t.id IN (:...ids)', { ids: teacherIds })
            .getMany()
        : [];
      const teacherMap = new Map(teachers.map((t) => [t.id, t]));

      const enriched = schedules.map((s) => {
        const teacher = teacherMap.get(s.teacherId);
        return {
          ...s,
          teacher: teacher ? { id: teacher.id, name: teacher.name } : undefined,
        };
      });

      return {
        success: true,
        data: enriched,
      };
    } catch {
      throw new InternalServerErrorException('Failed to fetch schedules.');
    }
  }

  // UPDATE and DELETE functions
  async update(user: CurrentUserPayload, id: string, dto: CreateScheduleDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const scheduleRepo = tenantDataSource.getRepository(Schedule);

      const existing = await scheduleRepo.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Schedule not found.');

      // Check 1: Teacher overlap — exclude self
      const teacherClash = await scheduleRepo
        .createQueryBuilder('s')
        .where('s.id != :id', { id })
        .andWhere('s.teacherId = :teacherId', { teacherId: dto.teacherId })
        .andWhere('s.dayOfWeek = :day', { day: dto.dayOfWeek })
        .andWhere('s.startTime < :endTime', { endTime: dto.endTime })
        .andWhere('s.endTime > :startTime', { startTime: dto.startTime })
        .getOne();

      if (teacherClash) {
        throw new ConflictException(
          `This teacher already has a class from ${teacherClash.startTime} to ${teacherClash.endTime} on ${dto.dayOfWeek}.`,
        );
      }

      // Check 2: Room overlap — exclude self
      const roomClash = await scheduleRepo
        .createQueryBuilder('s')
        .where('s.id != :id', { id })
        .andWhere('s.roomNumber = :room', { room: dto.roomNumber })
        .andWhere('s.dayOfWeek = :day', { day: dto.dayOfWeek })
        .andWhere('s.startTime < :endTime', { endTime: dto.endTime })
        .andWhere('s.endTime > :startTime', { startTime: dto.startTime })
        .getOne();

      if (roomClash) {
        throw new ConflictException(
          `Room ${dto.roomNumber} is already booked from ${roomClash.startTime} to ${roomClash.endTime} on ${dto.dayOfWeek}.`,
        );
      }

      // Check 3: Max 2 distinct class+section per teacher for canMarkAttendance=true (exclude self)
      if (dto.canMarkAttendance) {
        const existingSlots: { classId: string; section: string }[] =
          await scheduleRepo
            .createQueryBuilder('s')
            .select(['s.classId', 's.section'])
            .where('s.id != :id', { id })
            .andWhere('s.teacherId = :teacherId', { teacherId: dto.teacherId })
            .andWhere('s."canMarkAttendance" = true')
            .getMany();

        const distinctCombinations = new Set(
          existingSlots.map((s) => `${s.classId}|${s.section}`),
        );
        const newCombo = `${dto.classId}|${dto.section}`;

        if (!distinctCombinations.has(newCombo) && distinctCombinations.size >= 2) {
          throw new BadRequestException(
            `This teacher already has attendance marking enabled for ${distinctCombinations.size} class-section combinations. Maximum allowed is 2.`,
          );
        }
      }

      await scheduleRepo.update(id, {
        teacherId: dto.teacherId,
        classId: dto.classId,
        section: dto.section,
        subject: dto.subject,
        dayOfWeek: dto.dayOfWeek,
        startTime: dto.startTime,
        endTime: dto.endTime,
        roomNumber: dto.roomNumber,
        canMarkAttendance: dto.canMarkAttendance ?? true,
      });

      const updated = await scheduleRepo.findOne({ where: { id } });
      return { success: true, message: 'Schedule updated successfully.', data: updated };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (error instanceof ConflictException) throw error;
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException('Failed to update schedule.');
    }
  }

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
