import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Min,
} from 'class-validator'
import { CardTier } from '../enums'

export class CreateLoyaltyCardDto {
  @IsNumberString({}, { message: 'Phone number must contain only digits' })
  @Length(9, 9, { message: 'Phone number must be exactly 9 digits' })
  @IsNotEmpty()
  phoneNumber!: string

  @IsEmail({}, { message: 'Wrong email format' })
  @IsNotEmpty()
  email!: string

  @IsString()
  @MaxLength(255)
  @IsOptional()
  name?: string

  @IsInt()
  @Min(0)
  @IsOptional()
  pointsBalance?: number

  @IsString()
  @IsOptional()
  code?: string

  @IsEnum(CardTier)
  @IsOptional()
  tier?: CardTier

  @IsOptional()
  createdAt?: Date

  @IsOptional()
  updatedAt?: Date
}
