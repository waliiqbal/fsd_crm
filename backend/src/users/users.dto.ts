import { OmitType, PartialType } from '@nestjs/mapped-types';
import {
  ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength,
} from 'class-validator';
import { BUSINESSES, type Business } from '../common/constants.js';
import { normalizePhone } from '../common/normalize.js';
import { EmptyToUndefined, Normalize, Trim } from '../common/transforms.js';

export const PASSWORD_MIN = 8;
// bcrypt ignores everything after 72 bytes.
export const PASSWORD_MAX = 72;

export class CreateStaffDto {
  @Trim() @IsString() @IsNotEmpty({ message: 'Enter the name' }) @MaxLength(80)
  name: string;

  @Normalize((v) => v.toLowerCase())
  @Matches(/^[a-z][a-z0-9._]{2,29}$/, {
    message: 'Username: 3 to 30 letters or numbers, starting with a letter, no spaces',
  })
  username: string;

  @Normalize(normalizePhone) @Matches(/^0\d{9,10}$/, { message: 'Enter a valid phone number, like 03001234567' })
  phone: string;

  @Normalize((v) => v.toLowerCase()) @IsEmail({}, { message: 'Enter a valid email. The login is sent there' })
  email: string;

  /** Left empty, the server makes one. */
  @EmptyToUndefined() @IsOptional() @IsString() @MinLength(PASSWORD_MIN, { message: 'Password needs at least 8 characters' }) @MaxLength(PASSWORD_MAX)
  password?: string;

  @IsIn(['manager', 'staff']) role: 'manager' | 'staff';

  @IsArray() @ArrayMinSize(1, { message: 'Choose at least one business' }) @ArrayUnique() @IsIn(BUSINESSES, { each: true })
  businesses: Business[];

  @IsInt() @Min(0) @Max(100_000_000) salary: number;
}

export class UpdateStaffDto extends PartialType(OmitType(CreateStaffDto, ['password'] as const)) {
  @IsOptional() @IsBoolean() active?: boolean;
}

export class ResetPasswordDto {
  @EmptyToUndefined() @IsOptional() @IsString() @MinLength(PASSWORD_MIN, { message: 'Password needs at least 8 characters' }) @MaxLength(PASSWORD_MAX)
  password?: string;
}
