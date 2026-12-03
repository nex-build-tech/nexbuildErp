# NexBuild ERP — Multi-Tenancy Architecture & Security Isolation

## 1. Multi-Tenancy Model Overview

NexBuild ERP implements a **Shared Database, Host-Isolated Tenant Architecture** across Web (`*.nexbuilderp.com`), API (`apps/api`), and Mobile (`apps/mobile`) clients.

```text
Incoming Request
  ├── https://kings.nexbuilderp.com/...   ──► Nginx (Host: kings.nexbuilderp.com) ──► SPA + /api/v1
  ├── https://abc.nexbuilderp.com/...     ──► Nginx (Host: abc.nexbuilderp.com)   ──► SPA + /api/v1
  ├── https://erp.client.com/... (CNAME)  ──► Nginx (Host: erp.client.com)      ──► SPA + /api/v1
  └── Mobile APK (https://api.nexbuilderp.com + X-Tenant: kings)
                                                    │
                                                    ▼
                                         [ TenantMiddleware ]
```

A single deployed codebase powers all organizations (`tenants`) with isolated workspace URLs, pre-auth branding, module entitlements, RBAC permissions, sequential document numbering, and user/file partitioning.

---

## 2. Tenant Context Resolution Hierarchy

`TenantMiddleware` (`apps/api/src/common/middleware/tenant.middleware.ts`) resolves `req.tenant` using strict **host-authoritative precedence**:

1. **Health & Docs Bypass (`platform`):**  
   `/`, `/api/v1/health`, `/api/v1/health/*`, and `/api/docs` bypass tenant lookup so infrastructure probes succeed.

2. **Verified Custom Domain (`domain`):**  
   On non-platform hostnames, `TenantMiddleware` queries `tenant_domains` where `hostname = req.headers.host` and `verification_status = 'verified'`. Matched domains resolve strictly to their mapped tenant (ignoring client `X-Tenant` headers).

3. **Wildcard Subdomain (`subdomain`):**  
   `extractHostSubdomainSlug(hostname, ROOT_DOMAIN)` inspects `<slug>.<ROOT_DOMAIN>` (and `<slug>.localhost` in local development), ignoring reserved platform subdomains (`www`, `admin`, `api`, `app`, `superadmin`, `cdn`, `docs`, etc.). When matched:
   - Looks up active `tenants` row by `slug`.
   - Rejects `suspended` or `cancelled` tenants (`403 Forbidden`) and missing/deleted tenants (`404 Not Found`).
   - **Security invariant:** On tenant subdomains and verified custom domains, client-supplied `X-Tenant` headers are **never honored** to prevent cross-tenant header spoofing.

4. **Fail-Closed Unknown External Hostnames:**  
   If a non-platform domain has neither a verified `tenant_domains` record nor a valid `<slug>.<ROOT_DOMAIN>` match, the middleware fails closed with `404 Not Found`.

5. **Platform / Apex / Localhost (`nexbuilderp.com`, `www`, `admin`, `api`, `localhost`):**  
   - **`/api/v1/public/tenant-config` and `/api/v1/super-admin/*`:** Return platform context (`req.isPlatformHost = true`) unless an explicit non-reserved `?slug=` query (public bootstrap only) or `X-Tenant` header targets a valid tenant.
   - **Standard API routes on apex/mobile (`api.nexbuilderp.com` / `nexbuilderp.com`):** Resolve via explicit `X-Tenant` header (used by Mobile APKs) or default to `kings` for backward compatibility.

---

## 3. Authentication, JWT Binding & RBAC/Module Enforcement

### JWT Tenant Binding & MFA Challenges
- Access & refresh tokens bind `tid` (`tenantId`) alongside `sub` (`userId`), role metadata, and token type (`access` / `refresh`).
- `JwtStrategy` validates that the token `tid` matches the resolved active `req.tenant.id` (with controlled exceptions strictly for authenticated Super Admin platform management endpoints).
- Login MFA/2FA verification challenges issue short-lived signed `mfaChallengeToken` tokens (`REQUIRE_MFA_CHALLENGE_TOKEN`) verified on `verify-otp`, `verify-2fa`, and `resend-otp`.
- Workspace SSO handoff (`/api/v1/super-admin/tenants/:id/sso-token` -> `GET /sso?token=...` -> `POST /api/v1/auth/sso/exchange`) creates a single-use short-lived handoff token audited with IP/actor metadata so Super Admins can open a tenant subdomain workspace in one click.

### Fail-Closed Module Entitlements (`RequireModuleGuard`)
- Controller classes and routes decorated with `@RequireModule('<CODE>')` enforce database-backed `tenant_modules` entitlement checks (`enabled = true`).
- `RequireModuleGuard` derives `tenantId` authoritatively from `req.user?.tenantId ?? req.tenant?.id` and **never permits boss/admin role bypasses** when a module is disabled for the tenant.

### Role-Based Permissions (`@Permissions`)
- Route handlers enforce granular permissions via `@Permissions(...)` and `PermissionsGuard` backed by tenant-scoped `roles`, `permissions`, and `role_permissions` mappings.

---

## 4. Database Partitioning & Tenant Storage Isolation

Every tenant-owned operational table stores `tenant_id BIGINT NOT NULL` with composite uniqueness scoped by `tenant_id`:

| Table | Tenant Key | Isolation / Scoped Uniqueness |
|---|---|---|
| `tenants` | `id` (PK) | `UNIQUE(slug)`, branding columns & `mfa_enabled` |
| `tenant_domains` | `tenant_id` | `UNIQUE(hostname)`, `verification_status`, `is_primary` |
| `tenant_modules` | `tenant_id` | `UNIQUE(tenant_id, module_code)` |
| `users` | `tenant_id` | `UNIQUE(tenant_id, username)`, `UNIQUE(tenant_id, email)` |
| `roles` | `tenant_id` | `UNIQUE(tenant_id, code)` |
| `items`, `vendors`, `contractors` | `tenant_id` | `UNIQUE(tenant_id, code)` |
| `purchase_orders`, `goods_receipt_notes` | `tenant_id` | `UNIQUE(tenant_id, po_number / grn_number)` |
| `stock_balances` | `tenant_id` | `UNIQUE(tenant_id, warehouse_id, item_id, project_id)` |
| `work_orders`, `ra_bills` | `tenant_id` | `UNIQUE(tenant_id, wo_number / bill_number)` |
| `trushift_*` attendance & payroll tables | `tenant_id` | Tenant-scoped shifts, logs, roster locks, week-off assignments, overrides |

Uploaded attendance photos and attachments are partitioned under per-tenant storage prefixes and verified against `req.tenant.id` / authenticated tenant identity on retrieval so Tenant A cannot fetch Tenant B media URLs.

---

## 5. Pre-Auth Tenant Branding Engine (Web)

Before login renders, `TenantBootstrapProvider` resolves workspace branding via `GET /api/v1/public/tenant-config`:
- **Dynamic Visual Identity:** Company `name`, `tagline`, `loginHeading`, `logoUrl`, `faviconUrl`, `loginBackgroundUrl`.
- **Dynamic Theme Palette:** `primaryColor`, `secondaryColor`, and `accentColor` applied to MUI / Tailux CSS variables and browser `<title>` / favicon before sign-in.
- **Tenant-Enforced MFA Policy:** Exposes `mfaEnabled` so login UI and auth service enforce TOTP/OTP challenges per organization.

---

## 6. Security Invariants Summary

1. **Authoritative Request Context:** Tenant hosts bind strictly to Host/Domain and ignore client `X-Tenant` headers.
2. **Independent Numbering Series:** `document_series` sequences remain isolated per tenant.
3. **Fail-Closed Access:** Suspended/cancelled workspaces, unverified custom domains, unprovisioned modules, and cross-tenant tokens or IDs are denied explicitly.
4. **Scoped Audit Logs:** Security events, SSO handoffs, payroll locks, and domain changes record `tenant_id` and actor metadata in `audit_logs`.
