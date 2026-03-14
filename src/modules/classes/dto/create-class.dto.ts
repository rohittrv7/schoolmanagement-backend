import { IsString, IsNotEmpty, IsOptional, IsArray } from 'class-validator';

export class CreateClassDto {
  @IsString()
  @IsNotEmpty()
  className: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  sections?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  subjects?: string[];
}
