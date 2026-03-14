import { IsString, IsNotEmpty, IsOptional, IsEmail } from 'class-validator';

export class CreateStudentDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  rollNo: string;

  @IsString()
  @IsNotEmpty()
  classId: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  section?: string;

  @IsString()
  @IsOptional()
  parentPhone?: string;
}
