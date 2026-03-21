import { Injectable, InternalServerErrorException, ForbiddenException } from '@nestjs/common';
import { TenantConnectionService } from '../../core/database/tenant-connection.service';
import { Attendance } from './entities/attendance.entity';
import { Student } from '../students/entities/student.entity';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { MarkAttendanceDto } from './dto/create-attendance.dto';
import { UserRole } from 'src/common/enums/user-role.enum';

export interface StudentRecord {
  id: string;
  rollNo: string;
  name: string;
}

export interface UniqueClassRecord {
  classId: string;
  section: string;
}

interface RawClassRecord {
  className: string;
  sections: string | string[];
}

// 👇 FIX 3: Dropdown array ke items ko type diya
export interface DropdownItem {
  classId: string;
  section: string;
  value: string;
  label: string;
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly tenantConnectionService: TenantConnectionService,
  ) {}

  // ==========================================
  // 1. GET ASSIGNED CLASSES (Dropdown ke liye)
  // ==========================================
  async getAssignedClasses(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      // ---------------------------------------------------------
      // SCENARIO 1: Agar ADMIN ya STAFF login hai (Show All Classes)
      // ---------------------------------------------------------
      // (Agar UserRole import nahi hai, toh direct 'ADMIN' string use kar lena)
      if (user.role === UserRole.ADMIN || user.role === UserRole.STAFF) {
        // 👇 FIX: query ko type bata diya
        const classesList: RawClassRecord[] = await tenantDataSource.query(
          `SELECT "className", "sections" FROM "classes" WHERE status = 'active'`,
        );

        // 👇 FIX: Array ko type diya
        const formattedDropdown: DropdownItem[] = [];

        classesList.forEach((c: RawClassRecord) => {
          const sectionStr = c.sections || '';

          // isko explicitly unknown banakar string[] ya string me treat karenge
          const sectionsArray =
            typeof sectionStr === 'string' ? sectionStr.split(',') : sectionStr;

          if (Array.isArray(sectionsArray)) {
            sectionsArray.forEach((sec: string) => {
              const cleanSec = sec.trim();
              if (cleanSec && cleanSec !== '[]' && cleanSec !== '""') {
                formattedDropdown.push({
                  classId: c.className,
                  section: cleanSec,
                  value: `${c.className}|${cleanSec}`,
                  label: `${c.className} - ${cleanSec}`,
                });
              }
            });
          }
        });

        return { success: true, data: formattedDropdown };
      }

      // ---------------------------------------------------------
      // SCENARIO 2: Agar TEACHER login hai (Show Only Schedule-Assigned Classes)
      // ---------------------------------------------------------
      const teacherId = String(user.id);

      // Schedule table se teacher ki actual assigned class+section combinations fetch karo
      // Only show classes where canMarkAttendance = true
      const scheduleRows: { classId: string; section: string }[] = await tenantDataSource.query(
        `SELECT DISTINCT "classId", section FROM schedules WHERE "teacherId" = $1 AND status = 'active' AND "canMarkAttendance" = true`,
        [teacherId],
      );

      const formattedDropdown: DropdownItem[] = scheduleRows.map((row) => ({
        classId: row.classId,
        section: row.section,
        value: `${row.classId}|${row.section}`,
        label: `${row.classId} - ${row.section}`,
      }));

      return { success: true, data: formattedDropdown };
    } catch (error) {
      console.error('Fetch Assigned Classes Error:', error);
      throw new InternalServerErrorException(
        'Failed to fetch assigned classes.',
      );
    }
  }

  // ==========================================
  // 2. GET STUDENTS LIST WITH TODAY'S ATTENDANCE
  // ==========================================
  async getStudentsForAttendance(
    user: CurrentUserPayload,
    classId: string,
    section: string,
    date: string,
  ) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );

      // TEACHER guard: must have an active schedule with canMarkAttendance=true
      if (user.role === UserRole.TEACHER) {
        const allowed = await tenantDataSource.query(
          `SELECT 1 FROM schedules WHERE "teacherId" = $1 AND "classId" = $2 AND section = $3 AND status = 'active' AND "canMarkAttendance" = true LIMIT 1`,
          [String(user.id), classId, section],
        );
        if (!allowed.length) {
          throw new ForbiddenException('You are not assigned to mark attendance for this class.');
        }
      }

      const studentRepo = tenantDataSource.getRepository(Student);
      const attendanceRepo = tenantDataSource.getRepository(Attendance);

      // 1. Get all active students of this class & section
      const students = await studentRepo.find({
        where: { classId, section, status: 'active' },
        order: { rollNo: 'ASC' },
        select: ['id', 'rollNo', 'name'],
      });

      // 2. Check if attendance already exists for this date
      const existingAttendance = await attendanceRepo.find({
        where: { classId, section, date },
      });

      // Map format for fast lookup
      const attendanceMap = new Map<string, string>();
      existingAttendance.forEach((record) => {
        attendanceMap.set(record.studentId, record.status);
      });

      // 3. Merge data
      const responseData = students.map((s) => ({
        id: s.id,
        rollNo: s.rollNo,
        name: s.name,
        status: attendanceMap.get(s.id) || 'P', // Default Present agar mark nahi hui
      }));

      return { success: true, data: responseData };
    } catch {
      throw new InternalServerErrorException('Failed to fetch students.');
    }
  }

  // ==========================================
  // 3. MARK / UPDATE ATTENDANCE
  // ==========================================
  async markAttendance(user: CurrentUserPayload, dto: MarkAttendanceDto) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const attendanceRepo = tenantDataSource.getRepository(Attendance);
      const teacherId = String(user.id);

      // TEACHER guard: must have an active schedule with canMarkAttendance=true
      if (user.role === UserRole.TEACHER) {
        const allowed = await tenantDataSource.query(
          `SELECT 1 FROM schedules WHERE "teacherId" = $1 AND "classId" = $2 AND section = $3 AND status = 'active' AND "canMarkAttendance" = true LIMIT 1`,
          [teacherId, dto.classId, dto.section],
        );
        if (!allowed.length) {
          throw new ForbiddenException('You are not assigned to mark attendance for this class.');
        }
      }

      // 1. Delete existing records for this class/section/date (taaki duplicates na banein aur update aasan ho)
      await attendanceRepo.delete({
        classId: dto.classId,
        section: dto.section,
        date: dto.date,
      });

      // 2. Insert fresh records
      const attendanceRecords = dto.students.map((student) => {
        return attendanceRepo.create({
          studentId: student.studentId,
          classId: dto.classId,
          section: dto.section,
          date: dto.date,
          status: student.status,
          markedBy: teacherId,
        });
      });

      await attendanceRepo.save(attendanceRecords);

      return { success: true, message: 'Attendance marked successfully!' };
    } catch {
      throw new InternalServerErrorException('Failed to mark attendance.');
    }
  }

  // ==========================================
  // 4. GET STUDENT'S OWN ATTENDANCE (Monthly)
  // ==========================================
  async getMyAttendance(user: CurrentUserPayload) {
    try {
      const tenantDataSource =
        await this.tenantConnectionService.getTenantDataSource(
          user.email,
          user.dbUrl,
        );
      const attendanceRepo = tenantDataSource.getRepository(Attendance);
      const studentId = String(user.id);

      const records = await attendanceRepo.find({
        where: { studentId },
      });

      // Grouping by Month (e.g., "January", "February")
      const monthlyStats = new Map<
        string,
        { present: number; absent: number; leave: number; total: number }
      >();

      records.forEach((record) => {
        const dateObj = new Date(record.date);
        const monthName = dateObj.toLocaleString('default', { month: 'long' });

        if (!monthlyStats.has(monthName)) {
          monthlyStats.set(monthName, {
            present: 0,
            absent: 0,
            leave: 0,
            total: 0,
          });
        }

        const stats = monthlyStats.get(monthName);
        if (stats) {
          stats.total += 1;
          if (record.status === 'P') stats.present += 1;
          if (record.status === 'A') stats.absent += 1;
          if (record.status === 'L') stats.leave += 1;
        }
      });

      // Formatting array for UI
      const formattedStats: any[] = [];
      let overallPresent = 0;
      let overallTotal = 0;

      monthlyStats.forEach((stats, month) => {
        overallPresent += stats.present;
        overallTotal += stats.total;

        formattedStats.push({
          month,
          workingDays: stats.total,
          present: stats.present,
          absent: stats.absent,
          leave: stats.leave,
          percentage:
            stats.total > 0
              ? Math.round((stats.present / stats.total) * 100)
              : 0,
        });
      });

      const overallPercentage =
        overallTotal > 0
          ? ((overallPresent / overallTotal) * 100).toFixed(1)
          : '0.0';

      return {
        success: true,
        data: {
          overall: {
            percentage: Number(overallPercentage),
            presentDays: overallPresent,
            totalDays: overallTotal,
          },
          monthly: formattedStats,
        },
      };
    } catch {
      throw new InternalServerErrorException(
        'Failed to fetch attendance stats.',
      );
    }
  }
}
