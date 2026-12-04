/**
 * NexBuild ERP — PM2 Process Manager Template
 *
 * Copy to /var/www/builderp/ecosystem.config.cjs on the production server and
 * replace REPLACE_WITH_* placeholders (or load secrets via /var/www/builderp/apps/api/.env).
 *
 * IMPORTANT: Never commit the populated ecosystem.config.cjs file with live secrets.
 * Deployments via .github/workflows/deploy.yml run:
 *   pm2 startOrReload /var/www/builderp/ecosystem.config.cjs --update-env
 */
module.exports = {
  apps: [
    {
      name: 'builderp-api',
      cwd: '/var/www/builderp/apps/api',
      script: 'dist/main.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      kill_timeout: 5000,
      env: {
        NODE_ENV: 'production',
        PORT: 3010,
        ROOT_DOMAIN: 'nexbuilderp.com',
        CORS_ALLOW_SUBDOMAINS: 'true',
        CORS_ORIGIN: 'https://nexbuilderp.com,https://www.nexbuilderp.com,https://admin.nexbuilderp.com',
        REQUIRE_MFA_CHALLENGE_TOKEN: 'true',
        SWAGGER_ENABLED: 'false',
        // Prefer setting secrets in apps/api/.env or systemd/PM2 environment on the host:
        // DATABASE_URL: 'mysql://builderp:REPLACE_WITH_DB_PASSWORD@127.0.0.1:3306/builderp',
        // JWT_ACCESS_SECRET: 'REPLACE_WITH_64_CHAR_HEX_SECRET',
        // JWT_REFRESH_SECRET: 'REPLACE_WITH_64_CHAR_HEX_SECRET',
        // ENCRYPTION_KEY: 'REPLACE_WITH_64_CHAR_HEX_KEY',
      },
    },
  ],
};
