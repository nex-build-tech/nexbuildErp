import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{3,8}$/;
const SLUG_REGEX = /^[a-z0-9][a-z0-9-]{0,48}[a-z0-9]$/i;
const HOSTNAME_REGEX = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;

export class CreateTenantDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(50)
  @Matches(SLUG_REGEX, {
    message: 'Subdomain slug must be 2–50 lowercase alphanumeric or hyphen characters',
  })
  slug!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  plan?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  maxUsers?: number;

  @IsOptional()
  @IsString()
  @MaxLength(15)
  gstin?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  pan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  stateCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @IsOptional()
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'primaryColor must be a valid hex color (e.g. #2563eb)' })
  primaryColor?: string;

  @IsOptional()
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'secondaryColor must be a valid hex color' })
  secondaryColor?: string;

  @IsOptional()
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'accentColor must be a valid hex color' })
  accentColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  loginHeading?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  logoUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  loginBackgroundUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  faviconUrl?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  modules?: string[];

  // Boss / Owner Credentials (Role: boss)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  bossUsername?: string;

  @IsOptional()
  @IsEmail()
  bossEmail?: string;

  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  bossPassword?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  bossPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  bossFullName?: string;

  // Administrator Credentials (Role: admin)
  @IsOptional()
  @IsString()
  @MaxLength(100)
  adminUsername?: string;

  @IsOptional()
  @IsEmail()
  adminEmail?: string;

  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  adminPassword?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  adminPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  adminFullName?: string;
}

export class UpdateBrandingDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'primaryColor must be a valid hex color' })
  primaryColor?: string;

  @IsOptional()
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'secondaryColor must be a valid hex color' })
  secondaryColor?: string;

  @IsOptional()
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'accentColor must be a valid hex color' })
  accentColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  logoUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  loginBackgroundUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  faviconUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  loginHeading?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  branding?: string;
}

export class UpdateTenantStatusDto {
  @IsIn(['trial', 'active', 'suspended', 'cancelled'])
  status!: 'trial' | 'active' | 'suspended' | 'cancelled';
}

export class UpdateTenantPlanDto {
  @IsOptional()
  @IsIn(['starter', 'growth', 'enterprise', 'trial', 'custom'])
  plan?: 'starter' | 'growth' | 'enterprise' | 'trial' | 'custom';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  maxUsers?: number;
}

export class ModuleToggleItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  moduleCode!: string;

  @IsBoolean()
  enabled!: boolean;
}

export class UpdateTenantModulesDto {
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ModuleToggleItemDto)
  modules!: ModuleToggleItemDto[];
}

export class AddTenantDomainDto {
  @IsString()
  @IsNotEmpty()
  @Matches(HOSTNAME_REGEX, { message: 'Provide a valid domain hostname (e.g. erp.company.com)' })
  hostname!: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsIn(['subdomain', 'custom'])
  domainType?: 'subdomain' | 'custom';
}

export class UpdateTenantDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  @Matches(SLUG_REGEX, {
    message: 'Subdomain slug must be 2–50 lowercase alphanumeric or hyphen characters',
  })
  slug?: string;

  @IsOptional()
  @IsIn(['trial', 'active', 'suspended', 'cancelled'])
  status?: 'trial' | 'active' | 'suspended' | 'cancelled';

  @IsOptional()
  @IsIn(['starter', 'growth', 'enterprise', 'trial', 'custom'])
  plan?: 'starter' | 'growth' | 'enterprise' | 'trial' | 'custom';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  maxUsers?: number;

  @IsOptional()
  @IsString()
  @MaxLength(15)
  gstin?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  pan?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  stateCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  tagline?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  loginHeading?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== undefined && v !== '')
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'primaryColor must be a valid hex color' })
  primaryColor?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== undefined && v !== '')
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'secondaryColor must be a valid hex color' })
  secondaryColor?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== undefined && v !== '')
  @IsString()
  @Matches(HEX_COLOR_REGEX, { message: 'accentColor must be a valid hex color' })
  accentColor?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  logoUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  loginBackgroundUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  faviconUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  mfaEnabled?: boolean;
}
