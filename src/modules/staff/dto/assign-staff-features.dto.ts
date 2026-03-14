import { IsArray, IsString, IsOptional } from 'class-validator';

export class AssignStaffFeaturesDto {
  @IsArray({ message: 'assignedFeatures must be an array of strings' })
  @IsString({ each: true, message: 'Each feature code must be a string' })
  @IsOptional() // Optional isliye rakha hai taaki Admin empty array [] bhej kar saare features remove kar sake
  assignedFeatures?: string[];
}
