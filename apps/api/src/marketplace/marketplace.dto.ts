import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class PageQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24) limit = 12;
}
export class LoanQuery extends PageQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsString() @Matches(/^[a-z0-9-]{1,80}$/) category?: string;
  @IsOptional() @IsString() @Matches(/^[a-z0-9-]{1,100}$/) lender?: string;
  @IsOptional() @IsIn(['BANK', 'NBFC', 'OTHER']) type?: 'BANK' | 'NBFC' | 'OTHER';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000000000) amount?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(600) tenure?: number;
  @IsOptional() @IsIn(['name', 'newest', 'amount']) sort: 'name' | 'newest' | 'amount' = 'name';
}
