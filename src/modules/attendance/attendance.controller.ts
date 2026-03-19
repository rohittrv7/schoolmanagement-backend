import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { AttendanceService, DropdownItem } from './attendance.service';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth.guard';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { CurrentUserPayload } from 'src/common/interfaces/current-user.interface';
import { MarkAttendanceDto } from './dto/create-attendance.dto';

@Controller('attendance')
@UseGuards(JwtAuthGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // 1. TEACHER: Get Assigned Classes
  @Get('assigned-classes')
  getAssignedClasses(@CurrentUser() user: CurrentUserPayload): Promise<{ success: boolean; data: DropdownItem[] }> {
    return this.attendanceService.getAssignedClasses(user);
  }

  // 2. TEACHER: Get Students for a class
  @Get('students')
  getStudents(
    @CurrentUser() user: CurrentUserPayload,
    @Query('classId') classId: string,
    @Query('section') section: string,
    @Query('date') date: string,
  ) {
    return this.attendanceService.getStudentsForAttendance(
      user,
      classId,
      section,
      date,
    );
  }

  // 3. TEACHER: Submit Attendance
  @Post('mark')
  markAttendance(
    @CurrentUser() user: CurrentUserPayload,
    @Body() markAttendanceDto: MarkAttendanceDto,
  ) {
    return this.attendanceService.markAttendance(user, markAttendanceDto);
  }

  // 4. STUDENT: Get Own Attendance Dashboard
  @Get('my-stats')
  getMyAttendance(@CurrentUser() user: CurrentUserPayload) {
    return this.attendanceService.getMyAttendance(user);
  }
}
