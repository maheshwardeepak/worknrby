import { IsOptional, IsNumber, IsString, Min, Max } from 'class-validator'
import { Type } from 'class-transformer'

export class QueryJobDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  limit?: number = 20

  @IsOptional()
  @IsString()
  categoryId?: string

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  latitude?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  longitude?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  radiusKm?: number = 4

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minSalary?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxSalary?: number

  @IsOptional()
  @IsString()
  experienceRequired?: string

  @IsOptional()
  @IsString()
  sortBy?: string = 'match_score'

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  minMatchScore?: number = 50
}
