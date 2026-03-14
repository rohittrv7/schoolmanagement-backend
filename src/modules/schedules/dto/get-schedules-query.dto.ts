import { IsOptional, IsString } from 'class-validator';

export class GetSchedulesQueryDto {
  @IsOptional() @IsString() teacherId?: string;
  @IsOptional() @IsString() classId?: string;
  @IsOptional() @IsString() section?: string;
  @IsOptional() @IsString() dayOfWeek?: string;
}
