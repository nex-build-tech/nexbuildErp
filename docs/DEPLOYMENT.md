# NexBuild ERP — Production Deployment Guide

This guide covers deploying **NexBuild ERP** to AWS Lightsail / Ubuntu (22.04 or 24.04 LTS) with **wildcard subdomains** (`*.nexbuilderp.com`), **Let's Encrypt Wildcard SSL**, **Nginx same-origin reverse proxy**, **PM2 process manager**, **automated CI/CD** (`.github/workflows/deploy.yml`), and **optional client custom domains (CNAME)**.

---

## 1. Production Architecture Overview

```text
                             Internet
                                │
                                ▼
             [ Nginx Reverse Proxy (Port 80 / 443) ]
             [ Wildcard SSL: nexbuilderp.com & *.nexbuilderp.com ]
                                │
        ┌───────────────────────┴───────────────────────┐
        ▼                                               ▼
  Unified Multi-Tenant Web + API                 Mobile / Integration API
  Hosts:                                         Host:
    • nexbuilderp.com (Apex)                       • api.nexbuilderp.com
    • www.nexbuilderp.com                        Proxies / -> 127.0.0.1:3010
    • admin.nexbuilderp.com (Super Admin)
    • *.nexbuilderp.com (Tenant Workspaces)
    • Verified Custom CNAME Domains
  Static SPA: /var/www/builderp/apps/web/dist
  Proxy /api/ -> http://127.0.0.1:3010 (preserves Host: $host)
                                │
                                ▼
                       NestJS API (PM2 `builderp-api` on Port 3010)
                                │
                                ▼
                           MySQL 8.0+
```

> [!IMPORTANT]
> The Web SPA uses **same-origin API calls** (`/api/v1`) when `VITE_API_URL` is blank. Nginx MUST forward `proxy_set_header Host $host;` on `/api/` so `TenantMiddleware` resolves the exact organization from the browser hostname (for example `kings.nexbuilderp.com` or a verified custom CNAME domain).

---

## 2. Infrastructure & Sizing Guide

| Tenant Scale | CPU | RAM | Disk (NVMe/SSD) | Recommended Instance |
|---|---|---|---|---|
| **Starter (1–15 tenants, <100 users)** | 2 vCPU | 4 GB | 60 GB | Lightsail 4 GB / Hetzner CX22 |
| **Growth (15–75 tenants, <750 users)** | 4 vCPU | 8 GB | 100 GB | AWS `c6g.xlarge` / Lightsail 8 GB |
| **Enterprise (75+ tenants)** | 8 vCPU | 16 GB | 200 GB | Dedicated API + Managed RDS MySQL 8 |

---

## 3. DNS Configuration (`nexbuilderp.com`)

Configure your DNS provider (Cloudflare DNS-only or proxied Full Strict, Route53, etc.) pointing to your server IPv4:

| Type | Name / Host | Target / Value | Purpose |
|---|---|---|---|
| `A` | `@` (`nexbuilderp.com`) | `<SERVER_PUBLIC_IP>` | Apex domain & mobile API fallback |
| `A` | `www` (`www.nexbuilderp.com`) | `<SERVER_PUBLIC_IP>` | Public landing alias |
| `A` | `admin` (`admin.nexbuilderp.com`) | `<SERVER_PUBLIC_IP>` | Dedicated Super Admin portal |
| `A` | `api` (`api.nexbuilderp.com`) | `<SERVER_PUBLIC_IP>` | Dedicated Mobile / webhook API endpoint |
| `A` | `*` (`*.nexbuilderp.com`) | `<SERVER_PUBLIC_IP>` | Automatic wildcard routing for every onboarded tenant (`kings.nexbuilderp.com`, `abc.nexbuilderp.com`, etc.) |

### Client Custom Domains (Optional Enterprise CNAME)
1. Client adds a DNS `CNAME` record: `erp.clientdomain.com` -> `nexbuilderp.com`.
2. Super Admin registers `erp.clientdomain.com` in **Super Admin → Tenants → Domains** and marks/verifies it as `verified`.
3. Provision SSL for `erp.clientdomain.com` (see Nginx & Certbot section below).

---

## 4. Server Setup & System Hardening

On Ubuntu 22.04 / 24.04 LTS:

```bash
# Base utilities & firewall
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git ufw fail2ban nginx certbot python3-certbot-nginx

sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow http
sudo ufw allow https
sudo ufw enable

# Install Node.js 22 LTS, pnpm, and PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pnpm pm2

# Install & secure MySQL 8.0+ (if local to server)
sudo apt install -y mysql-server
sudo mysql_secure_installation

# Create ACME HTTP-01 challenge root (for custom domains)
sudo mkdir -p /var/www/certbot
```

---

## 5. Wildcard SSL Certificate (`nexbuilderp.com` & `*.nexbuilderp.com`)

Wildcard certificates (`*.nexbuilderp.com`) require the **ACME DNS-01 challenge**. Always cover **both** the root domain and wildcard in one certificate.

### Option A: Cloudflare DNS Plugin (Automated Renewal)
```bash
sudo apt install -y python3-certbot-dns-cloudflare

# Create /etc/letsencrypt/cloudflare.ini with:
# dns_cloudflare_api_token = YOUR_CLOUDFLARE_API_TOKEN
sudo chmod 600 /etc/letsencrypt/cloudflare.ini

sudo certbot certonly \
  --dns-cloudflare \
  --dns-cloudflare-credentials /etc/letsencrypt/cloudflare.ini \
  -d nexbuilderp.com \
  -d "*.nexbuilderp.com" \
  --agree-tos \
  -m ops@nexbuilderp.com \
  --non-interactive
```

### Option B: Manual DNS-01 Challenge (Any DNS Registrar)
```bash
sudo certbot certonly --manual --preferred-challenges=dns \
  -d nexbuilderp.com -d "*.nexbuilderp.com"
# Publish both _acme-challenge TXT records shown by Certbot and verify before continuing.
```

---

## 6. Nginx Multi-Tenant Reverse Proxy

Use the repository template at `deploy/nginx/nexbuilderp.com.conf`:

```bash
sudo cp /var/www/builderp/deploy/nginx/nexbuilderp.com.conf /etc/nginx/sites-available/nexbuilderp.com
sudo ln -sfn /etc/nginx/sites-available/nexbuilderp.com /etc/nginx/sites-enabled/nexbuilderp.com
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Key behaviors enforced by `deploy/nginx/nexbuilderp.com.conf`:
- **Unified Web + `/api/` proxy** on `nexbuilderp.com`, `www.nexbuilderp.com`, `admin.nexbuilderp.com`, and `*.nexbuilderp.com`.
- **Host header preservation (`proxy_set_header Host $host;`)** to `http://127.0.0.1:3010` so `TenantMiddleware` resolves tenants accurately.
- **No caching on `index.html`** (`Cache-Control: no-store, no-cache, must-revalidate`) and long-lived immutable caching on hashed `/assets/`.
- **Dedicated `api.nexbuilderp.com` server block** for Mobile APKs and webhooks.
- **Custom client CNAME template** commented at the bottom; after adding a block, issue TLS via:
  `sudo certbot --nginx -d erp.clientdomain.com`

---

## 7. Application Setup & PM2 Configuration

### Initial Server Provisioning
```bash
sudo mkdir -p /var/www/builderp
sudo chown -R $USER:$USER /var/www/builderp
cd /var/www/builderp

# Copy & configure production env (never commit real secrets)
cp apps/api/.env.example apps/api/.env
# Configure DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, ENCRYPTION_KEY,
# ROOT_DOMAIN=nexbuilderp.com, CORS_ALLOW_SUBDOMAINS=true, REQUIRE_MFA_CHALLENGE_TOKEN=true

# Copy & configure PM2 template (runs on Port 3010)
cp ecosystem.config.example.cjs /var/www/builderp/ecosystem.config.cjs
# Edit /var/www/builderp/ecosystem.config.cjs if needed for host environment overrides
```

### Build, Sync Schema & Launch PM2
```bash
cd /var/www/builderp
pnpm install --frozen-lockfile
pnpm --filter @builderp/shared build
pnpm --filter @builderp/api build

# Build Web SPA with empty VITE_API_URL so subdomains use same-origin /api/v1
VITE_API_URL="" VITE_ROOT_DOMAIN=nexbuilderp.com pnpm --filter @builderp/web build

# Idempotent SaaS & TruShift schema sync (runs safely on every deploy)
node /var/www/builderp/apps/api/scripts/sync-trushift-schema.cjs

# Start PM2 and persist across reboots
pm2 startOrReload /var/www/builderp/ecosystem.config.cjs --update-env
pm2 save
pm2 startup systemd
```

### CI/CD Automated Deployment
`.github/workflows/deploy.yml` runs on push to `main`:
1. Installs dependencies and builds `@builderp/shared`.
2. Type-checks, tests, and builds `@builderp/api`.
3. Type-checks and builds `@builderp/web` with `VITE_API_URL=""` and `VITE_ROOT_DOMAIN=nexbuilderp.com`.
4. Ships the build tarball + `apps/api/drizzle` + `sync-trushift-schema.cjs` + `deploy/` + `ecosystem.config.example.cjs` to Lightsail (preserving live `/var/www/builderp/ecosystem.config.cjs` and `apps/api/.env`).
5. Installs production workspace deps, runs `sync-trushift-schema.cjs`, reloads PM2 (`builderp-api` on port `3010`), and checks both:
   - `curl -fsS -H "X-Tenant: kings" http://127.0.0.1:3010/api/v1/health`
   - `curl -fsS -H "Host: kings.nexbuilderp.com" http://127.0.0.1:3010/api/v1/public/tenant-config`

---

## 8. Alternative Container Deployment (Docker)

If running containerized:

### `Dockerfile.api`
```dockerfile
FROM node:22-alpine AS builder
WORKDIR /app
RUN npm install -g pnpm
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages ./packages
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @builderp/shared build
COPY apps/api ./apps/api
RUN cd apps/api && pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN npm install -g pnpm
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/config/package.json ./packages/config/
COPY packages/shared/package.json ./packages/shared/
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY apps/api/package.json ./apps/api/
RUN pnpm --filter-prod "@builderp/api..." install --prod --frozen-lockfile
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/drizzle ./apps/api/drizzle
COPY --from=builder /app/apps/api/scripts/sync-trushift-schema.cjs ./apps/api/scripts/sync-trushift-schema.cjs
EXPOSE 3010
CMD ["node", "apps/api/dist/main.js"]
```

---

## 9. Automated Daily Backups Setup

Set up a root cron job to run the backup script every night at 2:00 AM:

```bash
sudo crontab -e
```
Add line:
```cron
0 2 * * * /var/www/builderp/scripts/backup-mysql.sh >> /var/log/builderp-backup.log 2>&1
```

---

## 10. Production Verification Checklist

- [ ] Node.js v22 LTS, `pnpm`, MySQL 8.0+, Nginx, and PM2 installed.
- [ ] DNS records `@`, `www`, `admin`, `api`, and `*` (`*.nexbuilderp.com`) resolve to the Lightsail public IP.
- [ ] Wildcard TLS certificate covers both `nexbuilderp.com` and `*.nexbuilderp.com`; `certbot renew --dry-run` succeeds.
- [ ] `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `ENCRYPTION_KEY` are unique random secrets ($\ge 32$ chars).
- [ ] `ROOT_DOMAIN=nexbuilderp.com`, `CORS_ALLOW_SUBDOMAINS=true`, and `REQUIRE_MFA_CHALLENGE_TOKEN=true` active in API environment.
- [ ] `deploy/nginx/nexbuilderp.com.conf` deployed and forwarding `Host $host` to `127.0.0.1:3010`.
- [ ] Smoke checks pass after deploy:
  - `https://nexbuilderp.com/api/v1/health` returns `200 OK`
  - `https://kings.nexbuilderp.com/api/v1/public/tenant-config` returns Kings branding (`slug: "kings"`)
  - Unknown host `https://nonexistent.nexbuilderp.com/api/v1/public/tenant-config` fails closed (`404`)
- [ ] Nightly MySQL backup cron verified and UFW limited to ports `22`, `80`, `443`.
