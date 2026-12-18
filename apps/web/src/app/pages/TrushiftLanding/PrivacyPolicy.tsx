import { Link, useLocation } from "react-router";
import { ArrowLeftIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";

export default function TrushiftPrivacyPolicyPage() {
  const { pathname } = useLocation();
  const backPath = pathname.includes("/ios") ? "/trushift-app/ios" : "/trushift-app";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheckIcon className="size-6 text-emerald-400" />
            <div>
              <h1 className="text-xl font-bold text-white">TruShift Privacy Policy</h1>
              <p className="text-xs text-slate-400">Effective Date: December 8, 2026</p>
            </div>
          </div>
          <Link
            to={backPath}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:text-indigo-300"
          >
            <ArrowLeftIcon className="size-4" />
            Back to TruShift
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5 text-sm leading-relaxed text-slate-300">
          <section className="space-y-1.5">
            <h2 className="text-base font-bold text-white">1. Overview</h2>
            <p>
              TruShift (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;the App&rdquo;), powered by NexBuild ERP,
              is an enterprise workforce attendance application used by authorized employees and site staff
              of registered organizations.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-bold text-white">2. Information We Collect</h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Account Information:</strong> Name, username, phone number, email, assigned role,
                and project site(s) provided by your organization administrator.
              </li>
              <li>
                <strong>Precise Location (GPS):</strong> Collected only when you open the attendance
                check-in/out screen to verify that you are within your assigned site&rsquo;s geofence.
                We do not track your location continuously in the background.
              </li>
              <li>
                <strong>Camera &amp; Selfie Photo:</strong> Used solely to capture an attendance verification
                photo stamped with GPS coordinates and timestamp at the time of check-in/out.
              </li>
              <li>
                <strong>Device &amp; Sync Metadata:</strong> Basic device/app version and timestamps for
                offline sync and audit security.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-bold text-white">3. How We Use Your Information</h2>
            <p>
              Your data is used strictly for workforce attendance, shift tracking, leave management,
              regularization approvals, and payroll/muster-roll reporting within your organization.
              We do <strong>not</strong> sell, rent, or share your personal data with third-party advertisers.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-bold text-white">4. Data Security &amp; Retention</h2>
            <p>
              All data is transmitted over encrypted HTTPS/TLS connections and stored in tenant-isolated
              databases. Attendance records and verification photos are retained according to your
              organization&rsquo;s HR and statutory compliance policies.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-bold text-white">5. Your Rights &amp; Contact</h2>
            <p>
              You may request access, correction, or deletion of your account data through your
              organization administrator or by contacting us at{" "}
              <a href="mailto:support@nexbuilderp.com" className="text-indigo-400 hover:underline">
                support@nexbuilderp.com
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
