import type { Env } from './env.schema';

/**
 * Returns a typed, nested configuration object derived from validated env vars.
 * Used by ConfigModule.forRoot({ load: [configuration] }).
 */
export const configuration = () => {
  const env = process.env as unknown as Env;

  return {
    app: {
      nodeEnv: env.NODE_ENV,
      port: env.PORT,
      rootDomain: (env.ROOT_DOMAIN || 'nexbuilderp.com').toLowerCase().trim(),
      corsOrigin: env.CORS_ORIGIN,
      corsAllowSubdomains: env.CORS_ALLOW_SUBDOMAINS !== false,
      swaggerEnabled: env.SWAGGER_ENABLED,
    },
    auth: {
      jwtAccessSecret: env.JWT_ACCESS_SECRET,
      jwtRefreshSecret: env.JWT_REFRESH_SECRET,
      jwtAccessExpiresIn: env.JWT_ACCESS_EXPIRES_IN || '30m',
      jwtRefreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN || '7d',
      allowMasterOtp: String(env.ALLOW_MASTER_OTP) !== 'false',
      requireMfaChallengeToken: String(env.REQUIRE_MFA_CHALLENGE_TOKEN) === 'true',
      masterOtp: process.env['MASTER_OTP'] || '999999',
      smsOtpEnabled: String(env.SMS_OTP_ENABLED) === 'true',
      allowPasswordResetSecret: String(env.ALLOW_PASSWORD_RESET_SECRET) !== 'false',
      passwordResetSecret: process.env['PASSWORD_RESET_SECRET'] || 'NEXBUILD_RESET_2026',
    },
    database: {
      url: env.DATABASE_URL,
    },
    redis: {
      url: env.REDIS_URL,
    },
    jwt: {
      accessSecret: env.JWT_ACCESS_SECRET,
      refreshSecret: env.JWT_REFRESH_SECRET,
      accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
      refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN,
    },
    minio: {
      endpoint: env.MINIO_ENDPOINT,
      port: env.MINIO_PORT,
      accessKey: env.MINIO_ACCESS_KEY,
      secretKey: env.MINIO_SECRET_KEY,
      bucket: env.MINIO_BUCKET,
    },
    smtp: {
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
    logging: {
      level: env.LOG_LEVEL,
    },
    cloudinary: {
      url: env.CLOUDINARY_URL,
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
      folder: env.CLOUDINARY_FOLDER || 'trushift',
    },
    firebase: {
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: env.FIREBASE_PRIVATE_KEY,
    },
    trushift: {
      maxAccuracyMeters: Number(env.TRUSHIFT_MAX_ACCURACY_METERS) || 30,
      maxLocationAgeSec: Number(env.TRUSHIFT_MAX_LOCATION_AGE_SEC) || 60,
      duplicateCooldownSec: Number(env.TRUSHIFT_DUPLICATE_COOLDOWN_SEC) || 120,
      appIntegrityMode: env.APP_INTEGRITY_MODE || 'off',
    },
  };
};

export type AppConfig = ReturnType<typeof configuration>;
