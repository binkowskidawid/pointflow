import { IsString, MinLength } from 'class-validator'

export class CheckCardStatusDto {
  @IsString()
  @MinLength(1)
  code!: string

  @IsString()
  @MinLength(9)
  phone!: string

  @IsString()
  @MinLength(1)
  slug!: string
}
