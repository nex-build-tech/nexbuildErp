import { z } from 'zod';

export const envSchema = z.object({
  // Application
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().min(1).max(65535).default(3000),

  // Database
  DATABASE_URL: z.string().url('DATABASE_URL must be a valid connection URL'),

  // Redis
  REDIS_URL: z.string().url('REDIS_URL must be a valid connection URL').optional(),

  // JWT
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // MinIO / S3
  MINIO_ENDPOINT: z.string().default('localhost'),
  MINIO_PORT: z.coerce.number().default(9000),
  MINIO_ACCESS_KEY: z.string().default('minioadmin'),
  MINIO_SECRET_KEY: z.string().default('minioadmin'),
  MINIO_BUCKET: z.string().default('builderp'),

  // SMTP
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),

  // CORS & SaaS Domains
  ROOT_DOMAIN: z.string().default('nexbuilderp.com'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  CORS_ALLOW_SUBDOMAINS: z
    .string()
    .transform((v) => v === 'true')
    .default('true'),

  // Logging
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),

  // Swagger
  SWAGGER_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),

  // Cloudinary Image Storage
  CLOUDINARY_URL: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default('trushift'),

  // Firebase Cloud Messaging
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),

  // TruShift Attendance Security & Policy
  TRUSHIFT_MAX_ACCURACY_METERS: z.coerce.number().min(5).max(500).default(30),
  TRUSHIFT_MAX_LOCATION_AGE_SEC: z.coerce.number().min(10).max(600).default(60),
  TRUSHIFT_DUPLICATE_COOLDOWN_SEC: z.coerce.number().min(10).max(3600).default(120),
  APP_INTEGRITY_MODE: z.enum(['off', 'warn', 'enforce']).default('off'),
  ALLOW_MASTER_OTP: z
    .string()
    .transform((v) => v === 'true')
    .default('true'),
  MASTER_OTP: z.string().optional(),
  SMS_OTP_ENABLED: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  SMS_GATEWAY_PROVIDER: z.enum(['fast2sms', 'msg91', 'textlocal', 'custom']).optional(),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_SENDER_ID: z.string().optional(),
  MSG91_OTP_FLOW_ID: z.string().optional(),
  MSG91_OTP_TEMPLATE_ID: z.string().optional(),
  MSG91_OTP_DLT_TE_ID: z.string().optional(),
  SMS_API_KEY: z.string().optional(),
  SMS_SENDER_ID: z.string().optional(),
  DLT_ENTITY_ID: z.string().optional(),
  DLT_TEMPLATE_ID: z.string().optional(),
  SMS_GATEWAY_URL: z.string().optional(),
  SMS_MESSAGE_TEMPLATE: z.string().optional(),
  ALLOW_PASSWORD_RESET_SECRET: z
    .string()
    .transform((v) => v === 'true')
    .default('true'),
  PASSWORD_RESET_SECRET: z.string().optional(),
  REQUIRE_MFA_CHALLENGE_TOKEN: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
});

export type Env = z.infer<typeof envSchema>;
