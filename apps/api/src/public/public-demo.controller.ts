import { Body, Controller, HttpCode, HttpStatus, OnModuleInit, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { sql } from 'drizzle-orm';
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
export class PublicDemoController implements OnModuleInit {
  constructor(private readonly databaseService: DatabaseService) {}

  async onModuleInit() {
    await this.databaseService.db.execute(sql`
      CREATE TABLE IF NOT EXISTS demo_requests (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        company VARCHAR(200) NULL,
        contact VARCHAR(150) NOT NULL,
        focus VARCHAR(120) NOT NULL DEFAULT 'Both Construction & Realty',
        source VARCHAR(64) NOT NULL DEFAULT 'nexbuild_landing',
        status ENUM('new', 'contacted', 'scheduled', 'closed') NOT NULL DEFAULT 'new',
        notes TEXT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX demo_requests_status_idx (status),
        INDEX demo_requests_created_idx (created_at)
      )
    `);
  }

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
