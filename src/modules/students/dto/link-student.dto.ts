import { IsString, IsNotEmpty, IsUUID, IsOptional } from 'class-validator';

export class LinkStudentDto {
  @IsString()
  @IsNotEmpty({ message: 'Student ID is required' })
  @IsUUID('4', { message: 'Student ID must be a valid UUID' })
  linkedStudentId: string;

  @IsString()
  @IsOptional()
  relationship?: string; // Brother, Sister, Cousin, etc.
}

export class AcceptLinkDto {
  @IsString()
  @IsNotEmpty({ message: 'Link ID is required' })
  @IsUUID('4', { message: 'Link ID must be a valid UUID' })
  linkId: string;
}

export class RejectLinkDto {
  @IsString()
  @IsNotEmpty({ message: 'Link ID is required' })
  @IsUUID('4', { message: 'Link ID must be a valid UUID' })
  linkId: string;
}
