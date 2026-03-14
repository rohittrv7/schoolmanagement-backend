import { IsString, IsNotEmpty, IsUUID } from 'class-validator';

export class LinkStudentDto {
  @IsString()
  @IsNotEmpty({ message: 'Student ID is required' })
  @IsUUID('4', { message: 'Student ID must be a valid UUID' })
  studentId: string;
}
