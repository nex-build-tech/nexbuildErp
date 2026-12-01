import { IsNotEmpty, IsString, IsEmail, IsOptional, IsNumber, MinLength, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateUserDto {
  @ApiProperty({ example: 'store_assist', description: 'Unique username' })
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  username!: string;

  @ApiProperty({ example: 'Ramesh Patel', description: 'Full Name' })
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty({ example: 'ramesh.patel@kingsbuilders.in', description: 'Email address' })
  @IsEmail()
  @IsNotEmpty()
  email!: string;

  @ApiPropertyOptional({ example: '+91 98200 66666', description: 'Mobile phone number' })
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiProperty({ example: 4, description: 'Role ID' })
  @IsNumber()
  @IsNotEmpty()
  roleId!: number;

  @ApiPropertyOptional({ example: 1, description: 'Tenant ID (Super admin only)' })
  @IsNumber()
  @IsOptional()
  tenantId?: number;

  @ApiPropertyOptional({ example: 'pass123', description: 'Initial password (defaults to username123)' })
  @IsString()
  @IsOptional()
  @MinLength(4)
  password?: string;

  @ApiPropertyOptional({ example: 'active', enum: ['active', 'inactive'] })
  @IsString()
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: 'active' | 'inactive';
}
