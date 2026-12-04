// Import Dependencies
import { useState, useMemo } from "react";
import { useSearchParams } from "react-router";
import {
  UserIcon,
  LockClosedIcon,
  ShieldCheckIcon,
  ClockIcon,
  ArrowRightIcon,
  EyeIcon,
  EyeSlashIcon,
  BuildingOffice2Icon,
  MapPinIcon,
  ChartBarIcon,
  DevicePhoneMobileIcon,
} from "@heroicons/react/24/outline";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";

// Local Imports
import { useTenantBootstrap } from "@/app/contexts/tenant/context";
import { useAuthContext } from "@/app/contexts/auth/context";
import axios from "@/utils/axios";
import { AuthFormValues, schema } from "./schema";
import { Page } from "@/components/shared/Page";
import NexBuildIcon from "@/assets/nexbuildLogo.svg?react";
import NexBuildIconWhite from "@/assets/nexbuildLogo-white.svg?react";
import {
  buildDynamicTenantBrandConfig,
  type TenantBrandConfig,
} from "./tenantConfig";

// ----------------------------------------------------------------------

export interface DemoUser {
  category: "exec" | "sales";
  roleTitle: string;
  name: string;
  username: string;
  password: string;
  color: string;
  badge: string;
  scopeTag: string;
  scopeDesc: string;
}

const ALL_DEMO_USERS: DemoUser[] = [
  {
    category: "exec",
    roleTitle: "Company Director / Boss",
    name: "Vikram Singh",
    username: "boss",
    password: "boss123",
    color: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    badge: "👑 Boss / Director",
    scopeTag: "Overview Only",
    scopeDesc: "Quick executive overview: pre-sales pipeline, collections & cashflow, inventory grid & MIS reports",
  },
  {
    category: "exec",
    roleTitle: "Tenant Administrator",
    name: "Rajesh Sharma",
    username: "admin",
    password: "admin123",
    color: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
    badge: "⚙️ Admin",
    scopeTag: "Pre + Post + Setup + Attendance",
    scopeDesc: "Full administrative suite: Pre-Sales, Post-Sales, Realty Setup, and Trushift Attendance",
  },
  {
    category: "sales",
    roleTitle: "VP & Head of Sales",
    name: "Vikram Malhotra",
    username: "saleshead",
    password: "sales123",
    color: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800",
    badge: "🎯 Sales Head",
    scopeTag: "Pre-Sales & Post-Sales",
    scopeDesc: "Full Pre-Sales CRM pipeline, site visits, cost sheets & Post-Sales bookings & collections",
  },
  {
    category: "sales",
    roleTitle: "Sales Executive",
    name: "Rahul Deshmukh",
    username: "salesexec",
    password: "exec123",
    color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    badge: "🤝 Sales Exec",
    scopeTag: "Pre-Sales & Post-Sales",
    scopeDesc: "Pre-sales inquiries, follow-ups, visits, cost sheets & Post-Sales bookings, receipts & ledger",
  },
  {
    category: "exec",
    roleTitle: "Site Manager (TruShift & Field)",
    name: "Amit Kumar",
    username: "sitemgr",
    password: "site123",
    color: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800",
    badge: "👷 Site Manager",
    scopeTag: "Field + Attendance",
    scopeDesc: "Site operations, stock issues, PO/GRN view & TruShift field attendance",
  },
  {
    category: "exec",
    roleTitle: "SaaS Super Administrator",
    name: "Platform Root Admin",
    username: "superadmin",
    password: "superadmin123",
    color: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800",
    badge: "🛡️ Super Admin",
    scopeTag: "Platform Only",
    scopeDesc: "SaaS platform configuration, onboarding tenants, dropdown masters & global settings",
  },
];

function buildWorkspaceDemoUsers(tenantSlug: string, tenantName: string): DemoUser[] {
  const normalizedSlug = (tenantSlug || "default").trim().toLowerCase();
  if (normalizedSlug === "platform-admin") {
    return ALL_DEMO_USERS.filter((u) => u.username === "superadmin");
  }
  if (normalizedSlug === "kings" || normalizedSlug === "default") {
    return ALL_DEMO_USERS;
  }
  return [
    {
      category: "exec",
      roleTitle: "Workspace Director / Boss",
      name: `${tenantName} Boss`,
      username: `${normalizedSlug}_boss`,
      password: "Boss123!",
      color: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800",
      badge: "👑 Boss",
      scopeTag: "Executive",
      scopeDesc: `Default onboarded Boss demo account for ${tenantName}`,
    },
    {
      category: "exec",
      roleTitle: "Workspace Administrator",
      name: `${tenantName} Admin`,
      username: `${normalizedSlug}_admin`,
      password: "Admin123!",
      color: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800",
      badge: "⚙️ Admin",
      scopeTag: "Full Workspace",
      scopeDesc: `Default onboarded Admin demo account for ${tenantName}`,
    },
  ];
}

type TabKey = "all" | "exec" | "sales";

// ─────────────────────────────────────────────
// SVG Background Patterns
// ─────────────────────────────────────────────

function PatternGrid({ color }: { color: string }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-[0.07]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke={color}
            strokeWidth="1"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#grid)" />
    </svg>
  );
}

function PatternDots({ color }: { color: string }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-[0.10]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="dots" x="0" y="0" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.5" fill={color} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#dots)" />
    </svg>
  );
}

function PatternDiagonal({ color }: { color: string }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-[0.07]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="diag" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="10" stroke={color} strokeWidth="2" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#diag)" />
    </svg>
  );
}

function PatternCircuit({ color }: { color: string }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-[0.07]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="circuit" x="0" y="0" width="80" height="80" patternUnits="userSpaceOnUse">
          <path
            d="M10 10 H 40 V 40 H 70 M 40 10 V 40 M 10 40 H 10 M 70 10 V 70 M 10 70 H 70"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeLinecap="round"
          />
          <circle cx="10" cy="10" r="3" fill={color} />
          <circle cx="40" cy="40" r="3" fill={color} />
          <circle cx="70" cy="70" r="3" fill={color} />
          <circle cx="70" cy="10" r="3" fill={color} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#circuit)" />
    </svg>
  );
}

function PatternHexagon({ color }: { color: string }) {
  return (
    <svg
      className="absolute inset-0 w-full h-full opacity-[0.06]"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id="hex" x="0" y="0" width="56" height="100" patternUnits="userSpaceOnUse">
          <polygon
            points="28,2 54,16 54,44 28,58 2,44 2,16"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <polygon
            points="28,52 54,66 54,94 28,108 2,94 2,66"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#hex)" />
    </svg>
  );
}

function TenantPattern({
  pattern,
  color,
}: {
  pattern: TenantBrandConfig["pattern"];
  color: string;
}) {
  switch (pattern) {
    case "dots":
      return <PatternDots color={color} />;
    case "diagonal":
      return <PatternDiagonal color={color} />;
    case "circuit":
      return <PatternCircuit color={color} />;
    case "hexagon":
      return <PatternHexagon color={color} />;
    default:
      return <PatternGrid color={color} />;
  }
}

// ─────────────────────────────────────────────
// Hero Left Panel
// ─────────────────────────────────────────────

function HeroPanel({ tenant }: { tenant: TenantBrandConfig }) {
  return (
    <div className="hidden lg:flex lg:w-[52%] relative overflow-hidden flex-col">
      {/* Hero Photograph */}
      <img
        src={tenant.heroImage}
        alt={tenant.name}
        className="absolute inset-0 w-full h-full object-cover object-center"
        loading="eager"
      />

      {/* Dark gradient overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(160deg, ${tenant.accentColor}99 0%, ${tenant.accentColorDark}77 45%, rgba(0,0,0,0.80) 100%)`,
        }}
      />

      {/* SVG Texture Pattern */}
      <TenantPattern pattern={tenant.pattern} color="#ffffff" />

      {/* Content on top */}
      <div className="relative z-10 flex flex-col h-full px-10 py-10">
        {/* Top: NexBuild Product Identity */}
        <a
          href="https://nexbuilderp.com/"
          className="flex items-center gap-3 w-fit transition-opacity hover:opacity-90"
        >
          {/* Dark glass pill so icon is always readable over any tinted overlay */}
          <div
            className="rounded-xl p-2.5 flex items-center justify-center shrink-0 shadow-lg"
            style={{
              background: "rgba(0,0,0,0.42)",
              border: "1px solid rgba(255,255,255,0.20)",
              backdropFilter: "blur(8px)",
            }}
          >
            <NexBuildIconWhite className="size-7 drop-shadow" />
          </div>
          <div style={{ textShadow: "0 1px 8px rgba(0,0,0,0.70)" }}>
            <div className="flex items-center gap-1.5">
              <span className="text-white font-black text-lg tracking-tight leading-none">
                NexBuild
              </span>
              {/* White badge � always visible regardless of accent overlay */}
              <span className="px-1.5 py-0.5 rounded text-[10px] font-extrabold tracking-widest uppercase leading-none border border-white/70 text-white bg-white/15">
                ERP
              </span>
            </div>
            <p className="text-white/80 text-[11px] mt-0.5 font-medium">
              Construction &amp; Realty Platform
            </p>
          </div>
        </a>

        {/* Middle: Tenant Brand */}
        <div className="flex-1 flex flex-col justify-center">
          {/* Tenant logo or initials badge */}
          {tenant.logoUrl ? (
            <div className="w-16 h-16 rounded-2xl border-2 border-white/30 bg-white/95 flex items-center justify-center mb-6 p-2 shadow-lg">
              <img
                src={tenant.logoUrl}
                alt={tenant.name}
                className="max-h-full max-w-full object-contain"
                onError={(e) => {
                  const img = e.currentTarget;
                  img.style.display = "none";
                  const fallback = img.nextElementSibling as HTMLElement | null;
                  if (fallback) fallback.style.display = "flex";
                }}
              />
              <span className="hidden items-center justify-center text-xl font-black text-gray-800">
                {tenant.logoInitials}
              </span>
            </div>
          ) : (
            <div
              className="w-16 h-16 rounded-2xl border-2 border-white/30 flex items-center justify-center mb-6 text-2xl font-black text-white backdrop-blur-sm"
              style={{ backgroundColor: `${tenant.accentColor}55` }}
            >
              {tenant.logoInitials}
            </div>
          )}

          <h1 className="text-white font-black text-3xl xl:text-4xl leading-tight tracking-tight mb-3">
            {tenant.name}
          </h1>

          <p className="text-white/80 text-base font-medium mb-2 leading-relaxed max-w-xs">
            {tenant.tagline}
          </p>

          <div className="flex items-center gap-1.5 text-white/60 text-sm mb-10">
            <MapPinIcon className="size-4 shrink-0" />
            <span>{tenant.location}</span>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-3 gap-3">
            {tenant.stats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-white/15 bg-white/10 backdrop-blur-sm p-3.5"
              >
                <div className="text-white font-black text-xl leading-none mb-1">
                  {stat.value}
                </div>
                <div className="text-white/60 text-[11px] font-medium leading-tight">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom: Trust badges */}
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/15">
          <div className="flex items-center gap-1.5 text-white/70 text-xs font-medium">
            <ShieldCheckIcon className="size-4 text-emerald-400" />
            <span>ISO 27001 Certified</span>
          </div>
          <div className="text-white/30 text-xs">•</div>
          <div className="flex items-center gap-1.5 text-white/70 text-xs font-medium">
            <ChartBarIcon className="size-4 text-blue-400" />
            <span>99.9% Uptime SLA</span>
          </div>
          <div className="text-white/30 text-xs">•</div>
          <div className="flex items-center gap-1.5 text-white/70 text-xs font-medium">
            <BuildingOffice2Icon className="size-4 text-amber-400" />
            <span>MahaRERA Compliant</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Main Login Page
// ─────────────────────────────────────────────

export default function SignIn() {
  const { tenantConfig } = useTenantBootstrap();
  const {
    login,
    verifyOtp,
    resendOtp,
    cancelOtp,
    otpChallenge,
    errorMessage,
    isLoading,
  } = useAuthContext();
  const [searchParams] = useSearchParams();
  const reason = searchParams.get("reason");
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  const [showPassword, setShowPassword] = useState(false);
  const [showOtp, setShowOtp] = useState(false);
  const [showDemoPanel, setShowDemoPanel] = useState(false);

  // OTP State
  const [otpValue, setOtpValue] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  // Password Reset Modal State
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStep, setResetStep] = useState<"request" | "confirm">("request");
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetStatusMsg, setResetStatusMsg] = useState<string | null>(null);
  const [resetErrMsg, setResetErrMsg] = useState<string | null>(null);
  const [resetSubmitting, setResetSubmitting] = useState(false);

  // Resolve dynamic tenant brand from /public/tenant-config
  const tenant = useMemo(
    () => buildDynamicTenantBrandConfig(tenantConfig),
    [tenantConfig],
  );
  const workspaceDemoUsers = useMemo(
    () => buildWorkspaceDemoUsers(tenant.slug, tenant.name),
    [tenant.slug, tenant.name],
  );
  const allowDemoLogins =
    import.meta.env.VITE_SHOW_DEMO_LOGINS !== "false" &&
    workspaceDemoUsers.length > 0;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const onSubmit = async (data: AuthFormValues) => {
    // Explicitly handle browser credential manager during authentic login
    if (typeof window !== "undefined" && "PasswordCredential" in window) {
      try {
        const cred = new (window as any).PasswordCredential({
          id: data.username,
          password: data.password,
          name: data.username,
        });
        navigator.credentials.store(cred).catch(() => {});
      } catch {}
    }
    await login({ username: data.username, password: data.password });
  };

  const handleDemoLogin = async (username: string, pass: string) => {
    // Clear DOM password input so Chrome does not flag an unsubmitted password to defer
    setValue("username", username);
    setValue("password", "");
    await login({ username, password: pass });
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpChallenge) return;
    if (otpValue.trim().length !== 6) {
      setOtpError("Please enter the complete 6-digit verification code.");
      return;
    }
    setOtpError(null);
    setIsVerifyingOtp(true);
    try {
      await verifyOtp({
        userId: otpChallenge.userId,
        otp: otpValue.trim(),
        ...(otpChallenge.mfaChallengeToken
          ? { mfaChallengeToken: otpChallenge.mfaChallengeToken }
          : {}),
      });
    } catch (err: any) {
      const rawMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "Invalid verification code. Please check your SMS and try again.";
      let msg = Array.isArray(rawMsg) ? rawMsg.join(", ") : rawMsg;
      if (typeof msg === "string" && (msg.includes("401") || msg.toLowerCase().includes("status code"))) {
        msg = "Invalid verification code. Please check your SMS and try again.";
      }
      setOtpError(msg);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge) return;
    try {
      setResendStatus(null);
      const res = await resendOtp(
        otpChallenge.userId,
        otpChallenge.mfaChallengeToken,
      );
      setResendStatus(res?.message || "A new verification code has been sent to your registered mobile.");
      setTimeout(() => setResendStatus(null), 5000);
    } catch {
      setResendStatus("Failed to resend OTP. Please try again.");
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetErrMsg(null);
    setResetStatusMsg(null);
    setResetSubmitting(true);
    try {
      const res = await axios.post("/auth/password/reset-request", {
        identifier: resetIdentifier.trim(),
      });
      const data = res.data?.data ?? res.data;
      setResetStatusMsg(
        data?.message ||
          "If an active account matches that identifier in this workspace, instructions have been issued.",
      );
      setResetStep("confirm");
    } catch (err: any) {
      setResetErrMsg(err?.message || "Unable to submit password reset request.");
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleConfirmPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetErrMsg(null);
    setResetStatusMsg(null);
    setResetSubmitting(true);
    try {
      const res = await axios.post("/auth/password/reset-confirm", {
        token: resetToken.trim(),
        newPassword: resetPassword,
      });
      const data = res.data?.data ?? res.data;
      setResetStatusMsg(
        data?.message || "Password updated. You may now sign in with your new password.",
      );
      setResetToken("");
      setResetPassword("");
    } catch (err: any) {
      setResetErrMsg(err?.message || "Invalid or expired reset token.");
    } finally {
      setResetSubmitting(false);
    }
  };

  const allTabs: Array<{ id: TabKey; label: string; count: number }> = [
    { id: "all", label: "All Roles", count: workspaceDemoUsers.length },
    {
      id: "exec",
      label: "Admin & Platform",
      count: workspaceDemoUsers.filter((u) => u.category === "exec").length,
    },
    {
      id: "sales",
      label: "Sales Team",
      count: workspaceDemoUsers.filter((u) => u.category === "sales").length,
    },
  ];
  const tabs = allTabs.filter((t) => t.id === "all" || t.count > 0);

  const effectiveTab = tabs.some((t) => t.id === activeTab) ? activeTab : "all";
  const displayedUsers =
    effectiveTab === "all"
      ? workspaceDemoUsers
      : workspaceDemoUsers.filter((u) => u.category === effectiveTab);

  return (
    <Page title={`${tenant.name} — NexBuild ERP Login`}>
      <div className="min-h-screen flex bg-white dark:bg-dark-900">
        {/* ── Left: Hero Panel ── */}
        <HeroPanel tenant={tenant} />

        {/* ── Right: Auth Panel ── */}
        <div className="flex-1 flex flex-col min-h-screen overflow-y-auto relative">
          {/* Subtle pattern on the right side too */}
          <div className="absolute inset-0 pointer-events-none">
            <TenantPattern pattern={tenant.pattern} color={tenant.accentColor} />
          </div>

          <div className="relative z-10 flex flex-col flex-1 px-6 sm:px-10 md:px-14 py-10">
            {/* Mobile: NexBuild logo + Tenant name (visible only on small) */}
            <div className="flex items-center gap-3 mb-10 lg:mb-0 lg:invisible">
              <div className="bg-slate-100 dark:bg-dark-800 rounded-xl p-2 flex items-center">
                <NexBuildIcon className="size-6 dark:hidden" />
                <NexBuildIconWhite className="size-6 hidden dark:block" />
              </div>
              <div>
                <span className="font-black text-sm text-slate-900 dark:text-white tracking-tight">
                  NexBuild ERP
                </span>
                <p className="text-xs text-slate-400 leading-none mt-0.5">
                  {tenant.name}
                </p>
              </div>
            </div>

            {/* Center the form vertically */}
            <div className="flex-1 flex flex-col justify-center max-w-sm w-full mx-auto">
              {/* Greeting */}
              <div className="mb-8">
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold mb-4 border"
                  style={{
                    color: tenant.accentColor,
                    borderColor: `${tenant.accentColor}50`,
                    backgroundColor: `${tenant.accentColor}10`,
                  }}
                >
                  <span className="size-1.5 rounded-full bg-current animate-pulse" />
                  {tenant.slug.toUpperCase()} · Secure Portal
                </div>

                <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                  {tenant.loginHeading}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
                  Sign in to your {tenant.name} workspace
                </p>
              </div>

              {/* Inactivity / Session Expired Notification */}
              {reason === "inactivity" && (
                <div className="mb-4 rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50 dark:bg-amber-900/20 px-3.5 py-3 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2.5">
                  <ClockIcon className="size-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>
                    You have been logged out after <strong>30 minutes of inactivity</strong>. Please sign in again.
                  </span>
                </div>
              )}

              {reason === "session_expired" && (
                <div className="mb-4 rounded-xl border border-blue-200 dark:border-blue-800/50 bg-blue-50 dark:bg-blue-900/20 px-3.5 py-3 text-xs text-blue-800 dark:text-blue-300 flex items-center gap-2.5">
                  <ShieldCheckIcon className="size-5 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span>
                    Your session has expired. Please sign in again to continue.
                  </span>
                </div>
              )}

              {otpChallenge ? (
                /* ── Two-Factor Authentication / Mobile OTP Screen ── */
                <div className="space-y-5 animate-in fade-in duration-200">
                  <div className="text-center">
                    <div
                      className="size-14 mx-auto rounded-2xl flex items-center justify-center mb-3 border shadow-sm"
                      style={{
                        backgroundColor: `${tenant.accentColor}15`,
                        borderColor: `${tenant.accentColor}40`,
                        color: tenant.accentColor,
                      }}
                    >
                      <DevicePhoneMobileIcon className="size-7" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                      Mobile OTP Verification
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      A 6-digit verification code has been dispatched to your mobile
                    </p>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-dark-800 text-slate-700 dark:text-slate-300 font-mono text-xs font-semibold mt-2.5">
                      <span>📱 {otpChallenge.phone || "+91 98200 •••••"}</span>
                      <span className="text-slate-400">({otpChallenge.username})</span>
                    </div>
                  </div>

                  {/* OTP Form */}
                  <form onSubmit={handleVerifyOtpSubmit} className="space-y-4">
                    <div>
                      <label className="block text-center text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                        Enter 6-Digit Code
                      </label>
                      <div className="relative">
                        <input
                          type={showOtp ? "text" : "password"}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          autoFocus
                          value={otpValue}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, "");
                            setOtpValue(val);
                            if (otpError) setOtpError(null);
                          }}
                          placeholder="••••••"
                          className="w-full text-center text-2xl tracking-[0.5em] font-mono font-bold py-3 px-10 rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-white placeholder:text-slate-300 focus:outline-none focus:ring-2 transition-all"
                          style={
                            {
                              "--tw-ring-color": `${tenant.accentColor}80`,
                            } as React.CSSProperties
                          }
                        />
                        <button
                          type="button"
                          onClick={() => setShowOtp((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          aria-label={showOtp ? "Hide OTP" : "Show OTP"}
                        >
                          {showOtp ? (
                            <EyeSlashIcon className="size-4.5" />
                          ) : (
                            <EyeIcon className="size-4.5" />
                          )}
                        </button>
                      </div>
                      {(otpError || errorMessage) && (
                        <p className="mt-2 text-xs text-center text-red-500 font-medium">
                          {otpError || errorMessage}
                        </p>
                      )}
                      {resendStatus && (
                        <p className="mt-2 text-xs text-center text-emerald-600 dark:text-emerald-400 font-medium">
                          {resendStatus}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={isVerifyingOtp || otpValue.length !== 6}
                      className="w-full py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                      style={{
                        background: `linear-gradient(135deg, ${tenant.accentColor} 0%, ${tenant.accentColorDark} 100%)`,
                        boxShadow: `0 4px 20px ${tenant.accentColor}50`,
                      }}
                    >
                      {isVerifyingOtp ? (
                        <>
                          <span className="size-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                          Verifying…
                        </>
                      ) : (
                        <>
                          Verify & Access ERP
                          <ArrowRightIcon className="size-4" strokeWidth="2" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-between text-xs pt-2">
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-medium underline-offset-2 hover:underline"
                      >
                        Resend OTP
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpValue("");
                          setOtpError(null);
                          cancelOtp();
                        }}
                        className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-medium underline-offset-2 hover:underline"
                      >
                        ← Back to Login
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                /* Login Form */
                <form
                  onSubmit={handleSubmit(onSubmit)}
                  autoComplete="on"
                  id="nexbuild-login-form"
                  className="space-y-4"
                >
                  {/* Username */}
                  <div>
                    <label htmlFor="login-username" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Username
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                        <UserIcon className="size-4 text-slate-400" strokeWidth="1.5" />
                      </span>
                      <input
                        {...register("username")}
                        id="login-username"
                        name="username"
                        type="text"
                        autoComplete="username"
                        placeholder="Enter your username"
                        className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all"
                        style={
                          {
                            "--tw-ring-color": `${tenant.accentColor}80`,
                          } as React.CSSProperties
                        }
                      />
                    </div>
                    {errors?.username && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors.username.message}
                      </p>
                    )}
                  </div>

                  {/* Password */}
                  <div>
                    <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                        <LockClosedIcon
                          className="size-4 text-slate-400"
                          strokeWidth="1.5"
                        />
                      </span>
                      <input
                        {...register("password")}
                        id="login-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        className="w-full pl-9 pr-11 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all"
                        style={
                          {
                            "--tw-ring-color": `${tenant.accentColor}80`,
                          } as React.CSSProperties
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                        tabIndex={-1}
                      >
                        {showPassword ? (
                          <EyeSlashIcon className="size-4" strokeWidth="1.5" />
                        ) : (
                          <EyeIcon className="size-4" strokeWidth="1.5" />
                        )}
                      </button>
                    </div>
                    {errors?.password && (
                      <p className="mt-1 text-xs text-red-500">
                        {errors.password.message}
                      </p>
                    )}
                  </div>

                  {/* Error message */}
                  {errorMessage && (
                    <div className="rounded-xl border border-red-200 dark:border-red-800/50 bg-red-50 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-400">
                      {errorMessage}
                    </div>
                  )}

                  {/* Remember me + Forgot */}
                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="size-3.5 rounded border-slate-300 dark:border-dark-600 accent-current"
                        style={{ accentColor: tenant.accentColor }}
                      />
                      <span className="text-xs text-slate-600 dark:text-slate-400">
                        Remember me
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetOpen(true);
                        setResetStep("request");
                        setResetErrMsg(null);
                        setResetStatusMsg(null);
                      }}
                      className="text-xs font-semibold transition-colors"
                      style={{ color: tenant.accentColor }}
                    >
                      Forgot password?
                    </button>
                  </div>

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-all shadow-lg disabled:opacity-60 disabled:cursor-not-allowed mt-2"
                    style={{
                      background: `linear-gradient(135deg, ${tenant.accentColor} 0%, ${tenant.accentColorDark} 100%)`,
                      boxShadow: `0 4px 20px ${tenant.accentColor}50`,
                    }}
                  >
                    {isLoading ? (
                      <>
                        <span className="size-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        Signing in…
                      </>
                    ) : (
                      <>
                        Sign In
                        <ArrowRightIcon className="size-4" strokeWidth="2" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Security note */}
              <div className="mt-6 rounded-xl border border-slate-100 dark:border-dark-700 bg-slate-50 dark:bg-dark-800/50 px-4 py-3 flex items-start gap-2.5">
                <ShieldCheckIcon className="size-4 text-emerald-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Role-Based Access Control
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                    Menus and dashboards auto-adapt to your assigned role. All
                    sessions are JWT-secured and audit-logged.
                  </p>
                </div>
              </div>

              {/* Demo Access Toggle (controlled by VITE_SHOW_DEMO_LOGINS) */}
              {allowDemoLogins && (
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setShowDemoPanel((v) => !v)}
                  className="w-full text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center justify-center gap-1.5 py-2 border border-dashed border-slate-200 dark:border-dark-600 rounded-xl transition-colors hover:border-slate-400"
                >
                  {showDemoPanel ? "▲ Hide" : "▼ Show"} demo role quick-login ({workspaceDemoUsers.length})
                </button>

                {showDemoPanel && (
                  <div className="mt-3 border border-slate-200 dark:border-dark-700 rounded-2xl overflow-hidden bg-white dark:bg-dark-800 shadow-sm">
                    {/* Tab strip */}
                    {tabs.length > 2 && (
                    <div className="flex items-center gap-1 p-2 bg-slate-100 dark:bg-dark-900/60 flex-wrap border-b border-slate-200 dark:border-dark-700">
                      {tabs.map((tab) => {
                        const isActive = effectiveTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all flex items-center gap-1 ${
                              isActive
                                ? "bg-white dark:bg-dark-700 text-slate-900 dark:text-white shadow-sm"
                                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            {tab.label}
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                                isActive
                                  ? "text-white"
                                  : "bg-slate-200 dark:bg-dark-600 text-slate-500"
                              }`}
                              style={
                                isActive
                                  ? { backgroundColor: tenant.accentColor }
                                  : {}
                              }
                            >
                              {tab.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    )}

                    {/* Role cards */}
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-dark-700">
                      {displayedUsers.map((user) => (
                        <button
                          key={user.username}
                          type="button"
                          onClick={() =>
                            handleDemoLogin(user.username, user.password)
                          }
                          className="w-full text-left p-3 hover:bg-slate-50 dark:hover:bg-dark-700/50 transition-colors flex items-center gap-3 group"
                        >
                          <span
                            className={`text-[10px] font-bold px-1.5 py-1 rounded-md border shrink-0 leading-none ${user.color}`}
                          >
                            {user.badge}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {user.name}
                              </span>
                              <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-dark-700 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-dark-600 shrink-0">
                                {user.scopeTag}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 truncate mt-0.5">
                              {user.roleTitle}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                              {user.username}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400 block">
                              {user.password}
                            </span>
                          </div>
                          <div
                            className="size-7 rounded-lg flex items-center justify-center shrink-0 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                            style={{ backgroundColor: tenant.accentColor }}
                          >
                            <ArrowRightIcon className="size-3.5" strokeWidth="2.5" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              )}
            </div>

            {resetOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-2xs">
                <div className="w-full max-w-md rounded-2xl bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 p-6 shadow-2xl space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Reset Workspace Password
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Scoped to {tenant.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setResetOpen(false)}
                      className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                    >
                      &times;
                    </button>
                  </div>

                  {resetErrMsg && (
                    <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                      {resetErrMsg}
                    </div>
                  )}
                  {resetStatusMsg && (
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
                      {resetStatusMsg}
                    </div>
                  )}

                  {resetStep === "request" ? (
                    <form onSubmit={handleRequestPasswordReset} className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Username or Work Email
                        </label>
                        <input
                          type="text"
                          required
                          value={resetIdentifier}
                          onChange={(e) => setResetIdentifier(e.target.value)}
                          placeholder="username or email"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setResetStep("confirm")}
                          className="text-xs font-medium text-slate-500 hover:underline"
                        >
                          I already have a token
                        </button>
                        <button
                          type="submit"
                          disabled={resetSubmitting}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white"
                          style={{ backgroundColor: tenant.accentColor }}
                        >
                          {resetSubmitting ? "Submitting..." : "Send Reset Link"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form onSubmit={handleConfirmPasswordReset} className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Reset Token
                        </label>
                        <input
                          type="text"
                          required
                          value={resetToken}
                          onChange={(e) => setResetToken(e.target.value)}
                          placeholder="Paste reset token"
                          className="w-full px-3 py-2 text-xs font-mono rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          New Password (min 8 characters)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={resetPassword}
                          onChange={(e) => setResetPassword(e.target.value)}
                          placeholder="New strong password"
                          className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-900 text-slate-900 dark:text-white"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setResetStep("request")}
                          className="text-xs font-medium text-slate-500 hover:underline"
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          disabled={resetSubmitting}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white"
                          style={{ backgroundColor: tenant.accentColor }}
                        >
                          {resetSubmitting ? "Updating..." : "Set New Password"}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="mt-8 text-center text-[11px] text-slate-400 dark:text-slate-500">
              © {new Date().getFullYear()} {tenant.name} &bull; Powered by{" "}
              <a
                href="https://nexbuilderp.com/"
                className="font-bold text-slate-600 dark:text-slate-300 hover:underline"
              >
                NexBuild ERP
              </a>{" "}
              &bull; All rights reserved
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}
