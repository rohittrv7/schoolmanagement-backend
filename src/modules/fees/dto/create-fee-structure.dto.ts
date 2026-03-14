import {
  IsString,
  IsNumber,
  IsArray,
  IsOptional,
  IsBoolean,
  ValidateNested,
  Min,
  ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class FeeTypeDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  amount: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;
}

export class LateFeeConfigDto {
  @ApiProperty()
  @IsBoolean()
  enabled: boolean;

  @ApiProperty()
  @IsNumber()
  @Min(0)
  amount: number;

  @ApiProperty()
  @IsString()
  type: 'fixed' | 'percentage';

  @ApiProperty()
  @IsNumber()
  @Min(0)
  gracePeriodDays: number;
}

export class DiscountConfigDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  type: 'fixed' | 'percentage';

  @ApiProperty()
  @IsNumber()
  @Min(0)
  value: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  conditions?: string;
}

export class InstallmentConfigDto {
  @ApiProperty()
  @IsBoolean()
  enabled: boolean;

  @ApiProperty()
  @IsNumber()
  @Min(1)
  numberOfInstallments: number;

  @ApiProperty({ type: [Date] })
  @IsArray()
  installmentDates: Date[];
}

export class CreateFeeStructureDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty()
  @IsString()
  academicYear: string;

  @ApiProperty({ type: [FeeTypeDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => FeeTypeDto)
  feeTypes: FeeTypeDto[];

  @ApiProperty({ required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => LateFeeConfigDto)
  lateFee?: LateFeeConfigDto;

  @ApiProperty({ required: false, type: [DiscountConfigDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DiscountConfigDto)
  discounts?: DiscountConfigDto[];

  @ApiProperty({ required: false })
  @IsOptional()
  @ValidateNested()
  @Type(() => InstallmentConfigDto)
  installments?: InstallmentConfigDto;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  frequency?: string;
}
