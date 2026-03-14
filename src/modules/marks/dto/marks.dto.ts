import { IsString, IsArray, IsNumber, IsOptional, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class StudentMarkDto {
  @IsString()
  studentId: string;

  @IsNumber()
  marks: number;
}

export class SubmitMarksDto {
  @IsString()
  classId: string;

  @IsString()
  section: string;

  @IsString()
  subject: string;

  @IsString()
  examName: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StudentMarkDto)
  marks: StudentMarkDto[];
}
