import {
  IsString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsUrl,
  IsArray,
  ArrayNotEmpty,
} from 'class-validator';

// 1. School Add Karne Ke Liye
export class CreateSchoolDto {
  @IsString()
  @IsNotEmpty()
  schoolName: string;

  @IsString()
  @IsNotEmpty()
  principalName: string;

  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsNotEmpty()
  dbUrl: string; // Ye plain text me aayega, backend encrypt karega
}

// 2. Settings Update Karne Ke Liye
export class UpdateSettingsDto {
  @IsString()
  @IsOptional()
  platformName?: string;

  @IsEmail()
  @IsOptional()
  supportEmail?: string;

  @IsBoolean()
  @IsOptional()
  maintenanceMode?: boolean;

  @IsBoolean()
  @IsOptional()
  emailNotifications?: boolean;
}

// 3. Super Admin Profile Update Karne Ke Liye
export class UpdateProfileDto {
  @IsString()
  @IsOptional()
  fullName?: string;

  @IsUrl()
  @IsOptional()
  avatarUrl?: string;
}

export class UpdateSchoolFeaturesDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  featureCodes: string[]; // Example: ['ATTENDANCE', 'TRANSPORT']
}
