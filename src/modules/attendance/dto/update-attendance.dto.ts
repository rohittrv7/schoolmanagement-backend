import { PartialType } from '@nestjs/swagger';
import { AttendanceStudentDto } from './create-attendance.dto';

export class UpdateAttendanceDto extends PartialType(AttendanceStudentDto) {}
