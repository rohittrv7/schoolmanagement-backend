import {
  IsString,
  IsNotEmpty,
  IsArray,
  ValidateNested,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AttendanceStudentDto {
  @IsString()
  @IsNotEmpty()
  studentId: string;

  @IsString()
  @IsIn(['P', 'A', 'L'])
  status: string;
}

export class MarkAttendanceDto {
  @IsString()
  @IsNotEmpty()
  classId: string;

  @IsString()
  @IsNotEmpty()
  section: string;

  @IsString()
  @IsNotEmpty()
  date: string; // Format: YYYY-MM-DD

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttendanceStudentDto)
  students: AttendanceStudentDto[];
}
