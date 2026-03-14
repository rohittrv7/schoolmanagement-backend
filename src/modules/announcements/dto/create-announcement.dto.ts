import { Type } from 'class-transformer';
import { IsString, IsNotEmpty, IsOptional, IsInt, Min } from 'class-validator';

export class CreateAnnouncementDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsNotEmpty()
  message: string;

  @IsString()
  @IsOptional()
  type?: string;

  // Future fields validation
  @IsString()
  @IsOptional()
  targetAudience?: string;
}

export class GetAnnouncementsQueryDto {
  @IsOptional()
  @IsString()
  type?: string; // 'General', 'Exam', 'Holiday' waghera filter karne ke liye

  @IsOptional()
  @IsString()
  search?: string; // Title ya message me search karne ke liye

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;
}
