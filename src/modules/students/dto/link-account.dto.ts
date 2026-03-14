import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LinkAccountDto {
  @ApiProperty({
    description: 'Email of the sibling student account to link',
    example: 'sibling@school.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Password of the sibling student account',
    example: 'password123',
  })
  @IsString()
  @MinLength(6)
  password: string;
}

export class SwitchAccountDto {
  @ApiProperty({
    description: 'Student ID to switch to',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsString()
  studentId: string;
}
