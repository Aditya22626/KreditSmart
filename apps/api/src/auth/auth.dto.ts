import { IsEmail, IsString, Length, MaxLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class EmailDto {
  @ApiProperty({ example: 'person@example.com' })
  @IsEmail() @MaxLength(254) email!: string;
}
export class LoginDto extends EmailDto {
  @ApiProperty({ writeOnly: true })
  @IsString() @Length(1, 128) password!: string;
}
export class RegisterDto extends EmailDto {
  @ApiProperty() @IsString() @Length(2, 120) @Matches(/\S/) displayName!: string;
  @ApiProperty({ writeOnly: true, minLength: 12 })
  @IsString() @Length(12, 128) password!: string;
}
export class TokenDto {
  @ApiProperty({ writeOnly: true }) @IsString() @Matches(/^[A-Za-z0-9_-]{43}$/) token!: string;
}
export class VerifyDto extends TokenDto {
  @ApiProperty({ writeOnly: true }) @IsString() @Length(12, 128) password!: string;
}
export class ResetDto extends TokenDto {
  @ApiProperty({ writeOnly: true, minLength: 12 }) @IsString() @Length(12, 128) password!: string;
}

export class ConfirmPasswordDto {
  @ApiProperty({ writeOnly: true }) @IsString() @Length(1, 128) password!: string;
}
export class ChangePasswordDto extends ConfirmPasswordDto {
  @ApiProperty({ writeOnly: true, minLength: 12 }) @IsString() @Length(12, 128) newPassword!: string;
}
