import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, IsEnum } from 'class-validator';

export enum AccountType {
  jobseeker = 'jobseeker',
  employer = 'employer',
}

export class SendOtpDto {
  @ApiProperty({ example: '9876543210', description: 'Phone number (10 digits)' })
  @IsString()
  phone!: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: '9876543210', description: 'Phone number (10 digits)' })
  @IsString()
  phone!: string;

  @ApiProperty({ example: '123456', description: '6-digit OTP' })
  @IsString()
  @Length(6, 6)
  otp!: string;

  @ApiProperty({ enum: AccountType, description: 'Account type for new users' })
  @IsEnum(AccountType)
  accountType!: AccountType;
}

export class SendEmailOtpDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email!: string;
}

export class VerifyEmailOtpDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp!: string;
}

export class RefreshTokenDto {
  @ApiProperty({ description: 'Refresh token' })
  @IsString()
  refreshToken!: string;
}

export class AuthResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;

  @ApiProperty()
  userId!: string;

  @ApiProperty()
  accountType!: string;

  @ApiProperty({ required: false })
  profileComplete?: boolean;
}
