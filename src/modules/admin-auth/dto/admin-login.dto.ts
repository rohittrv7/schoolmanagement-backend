import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class UniversalLoginDto {
  @IsString()
  @IsNotEmpty()
  schoolCode: string; // Ya aap schoolEmail bhi use kar sakte hain agar code nahi banaya hai

  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
