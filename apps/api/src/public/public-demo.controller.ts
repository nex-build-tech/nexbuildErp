import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { DatabaseService } from '../database/database.service';
import { demoRequests } from '../database/schema';

export class CreateDemoRequestDto {
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  company?: string;

  @IsString()
  @MinLength(3)
  @MaxLength(150)
  contact!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  focus?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  source?: string;
}

@ApiTags('public')
@Controller('public')
export class PublicDemoController {
  constructor(private readonly databaseService: DatabaseService) {}

  @Post('demo-requests')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Submit a public Book a Demo request from landing page' })
  async createDemoRequest(@Body() dto: CreateDemoRequestDto) {
    const name = dto.name.trim();
    const contact = dto.contact.trim();
    const company = dto.company?.trim() || null;
    const focus = dto.focus?.trim() || 'Both Construction & Realty';
    const source = dto.source?.trim() || 'nexbuild_landing';

    const [inserted] = await this.databaseService.db
      .insert(demoRequests)
      .values({
        name,
        company,
        contact,
        focus,
        source,
      });

    return {
      success: true,
      id: inserted.insertId,
      message: 'Demo request received',
    };
  }
}
