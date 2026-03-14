import { IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class GetStudentsQueryDto {
  @IsOptional()
  @IsString()
  search?: string; // Name ya Roll No ke liye

  @IsOptional()
  @IsString()
  classId?: string;

  @IsOptional()
  @IsString()
  section?: string;

  // Type transform string se number me convert karega (kyunki URL query hamesha string hoti hai)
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
