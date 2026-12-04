import {
  CameraIcon,
  DevicePhoneMobileIcon,
  EnvelopeIcon,
  LockClosedIcon,
  MapPinIcon,
  ShieldCheckIcon,
  TrashIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import { Link } from "react-router";

import NexBuildHorizontalWhite from "@/assets/nexbuild-horizontal-white.svg?react";
import { Page } from "@/components/shared/Page";

export default function PrivacyPolicyPage() {
  return (
    <Page title="Privacy Policy — TrueShift">
      <div className="min-h-screen bg-[#F8FAFC] text-[#1F2937]">
        {/* Header */}
        <header className="bg-[#17365D] text-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
            <Link to="/" aria-label="NexBuildERP Home">
              <NexBuildHorizontalWhite className="h-8 w-auto" />
            </Link>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#F5A524]">
              TrueShift Privacy Policy
            </span>
          </div>

          <div className="mx-auto max-w-4xl px-4 pb-10 pt-6 text-center sm:px-6 lg:px-8">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              TrueShift<span className="text-[#F5A524]">.</span> Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-[#DCE6F4]">
              Effective Date: December 2, 2026 &nbsp;|&nbsp; App Package:{" "}
              <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">
                com.nexbuild.trueshift
              </code>
            </p>
          </div>
        </header>

        {/* Body */}
        <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
          <article className="space-y-8 rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-sm sm:p-10">
            {/* 1. Overview */}
            <section>
              <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-2">
                <ShieldCheckIcon className="h-5 w-5 text-[#17365D]" />
                <h2 className="text-lg font-bold text-[#17365D]">1. Overview</h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#374151]">
                This Privacy Policy explains how <strong>TrueShift</strong>{" "}
                (developed and operated by <strong>NexBuild Technologies</strong>{" "}
                for organizations using NexBuildERP workforce attendance)
                collects, uses, stores, protects, and shares user and device
                data. By installing or using the TrueShift Android application,
                you agree to the data practices described in this policy.
              </p>
            </section>

            {/* 2. Data Collected */}
            <section>
              <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-2">
                <DevicePhoneMobileIcon className="h-5 w-5 text-[#17365D]" />
                <h2 className="text-lg font-bold text-[#17365D]">
                  2. Data We Collect &amp; App Permissions
                </h2>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
                  <div className="flex items-center gap-2 font-semibold text-[#17365D]">
                    <CameraIcon className="h-4 w-4 text-[#F5A524]" />
                    <span>Camera &amp; Attendance Selfies</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                    Uses <code>android.permission.CAMERA</code> strictly when
                    you initiate Punch In or Punch Out to capture a live
                    selfie, verify employee identity/liveness, and embed site
                    watermark details (timestamp, site name, and coordinates).
                    The camera is never accessed in the background.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4">
                  <div className="flex items-center gap-2 font-semibold text-[#17365D]">
                    <MapPinIcon className="h-4 w-4 text-[#F5A524]" />
                    <span>Precise &amp; Approximate Location</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                    Uses <code>ACCESS_FINE_LOCATION</code> and{" "}
                    <code>ACCESS_COARSE_LOCATION</code> only when checking site
                    geofence status or submitting an attendance punch.{" "}
                    <strong>No background location tracking</strong> is
                    performed.
                  </p>
                </div>
              </div>

              <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#374151]">
                <li>
                  <strong>Account &amp; Employment Profile:</strong> Employee
                  name, mobile phone number, employee code/ID, role, shift
                  schedule, assigned work site(s), and organization/tenant
                  identifier used for OTP authentication and attendance
                  attribution.
                </li>
                <li>
                  <strong>Attendance, Leave &amp; Regularization Records:</strong>{" "}
                  Punch-in and punch-out timestamps, geofence verification
                  status, work hours, leave applications, and regularization
                  remarks submitted by you.
                </li>
                <li>
                  <strong>Device &amp; Notification Metadata:</strong> Device
                  model and binding identifier (to prevent proxy attendance) and
                  Firebase Cloud Messaging (FCM) push token (to send shift and
                  punch reminders).
                </li>
              </ul>
            </section>

            {/* 3. Purpose / How Data Is Used */}
            <section>
              <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-2">
                <LockClosedIcon className="h-5 w-5 text-[#17365D]" />
                <h2 className="text-lg font-bold text-[#17365D]">
                  3. How We Use Your Data
                </h2>
              </div>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#374151]">
                <li>
                  To authenticate employees securely using registered mobile
                  numbers and OTP verification.
                </li>
                <li>
                  To verify that attendance punches occur inside authorized site
                  geofence boundaries with live photo proof.
                </li>
                <li>
                  To maintain accurate daily attendance logs, work hours, muster
                  rolls, leave balances, and approval workflows for your
                  employer.
                </li>
                <li>
                  To detect mock GPS spoofing, prevent unauthorized device
                  sharing, and send operational shift reminders.
                </li>
              </ul>
            </section>

            {/* 4. Data Sharing */}
            <section>
              <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-2">
                <UserGroupIcon className="h-5 w-5 text-[#17365D]" />
                <h2 className="text-lg font-bold text-[#17365D]">
                  4. Data Sharing &amp; Third Parties
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#374151]">
                We do <strong>not</strong> sell, rent, or trade user data, and
                we do not share your information with third-party advertising
                networks. User data is shared only with the following categories
                of parties strictly to provide the attendance service:
              </p>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#374151]">
                <li>
                  <strong>Your Employer / Organization Administrators:</strong>{" "}
                  Authorized HR managers, site engineers, and tenant admins of
                  your employing company inside NexBuildERP to manage payroll,
                  shifts, and site attendance.
                </li>
                <li>
                  <strong>Cloud Hosting &amp; Media Storage Providers:</strong>{" "}
                  Encrypted cloud servers (AWS) hosting the NexBuildERP backend
                  and cloud object storage (Cloudinary) storing attendance punch
                  selfie images.
                </li>
                <li>
                  <strong>Push Notification Provider:</strong> Google Firebase
                  Cloud Messaging (FCM) solely for delivering shift and approval
                  notifications to your registered device.
                </li>
                <li>
                  <strong>Legal &amp; Regulatory Authorities:</strong> Only when
                  required by applicable law, court order, or statutory audit.
                </li>
              </ul>
            </section>

            {/* 5. Security & Retention */}
            <section>
              <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-2">
                <LockClosedIcon className="h-5 w-5 text-[#17365D]" />
                <h2 className="text-lg font-bold text-[#17365D]">
                  5. Data Security &amp; Retention
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#374151]">
                All data transmitted between the TrueShift mobile app and
                NexBuildERP servers is encrypted in transit via HTTPS/TLS.
                Attendance logs, selfie proof, and employee profiles are
                retained for as long as your employing organization maintains an
                active tenant subscription or as required under applicable labor
                and payroll retention laws.
              </p>
            </section>

            {/* 6. User Rights & Deletion */}
            <section>
              <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] pb-2">
                <TrashIcon className="h-5 w-5 text-[#17365D]" />
                <h2 className="text-lg font-bold text-[#17365D]">
                  6. Your Rights &amp; Data Deletion Requests
                </h2>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#374151]">
                You may request access to, correction of, or deletion of your
                personal account and attendance data by contacting your
                organization&apos;s HR/ERP administrator or emailing our privacy
                team directly. Upon verifying your identity (and subject to
                statutory employer retention requirements), we will delete or
                anonymize your personal data within a reasonable period.
              </p>
            </section>

            {/* 7. Children's Privacy & Updates */}
            <section>
              <h2 className="border-b border-[#E5E7EB] pb-2 text-lg font-bold text-[#17365D]">
                7. Children&apos;s Privacy &amp; Policy Updates
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#374151]">
                TrueShift is an enterprise workforce attendance application
                intended strictly for employed personnel aged 18 and above and
                does not knowingly collect data from children. We may update
                this Privacy Policy from time to time; any changes will be
                published directly on this page with an updated Effective Date.
              </p>
            </section>

            {/* 8. Contact */}
            <section className="rounded-xl border border-[#DCE6F4] bg-[#F1F5F9] p-5">
              <div className="flex items-center gap-2 font-bold text-[#17365D]">
                <EnvelopeIcon className="h-5 w-5 text-[#F5A524]" />
                <span>8. Contact Information</span>
              </div>
              <p className="mt-2 text-sm text-[#374151]">
                <strong>NexBuild Technologies — TrueShift Privacy Support</strong>
                <br />
                Email:{" "}
                <a
                  href="mailto:helpdesk@nex-build.com"
                  className="font-semibold text-[#17365D] underline"
                >
                  helpdesk@nex-build.com
                </a>
                <br />
                Website:{" "}
                <a
                  href="https://nexbuilderp.com"
                  className="font-semibold text-[#17365D] underline"
                >
                  https://nexbuilderp.com
                </a>
              </p>
            </section>
          </article>
        </main>

        {/* Footer */}
        <footer className="border-t border-[#E5E7EB] bg-white py-6 text-center text-xs text-[#6B7280]">
          <p>
            © {new Date().getFullYear()} NexBuild Technologies. All rights
            reserved. &nbsp;|&nbsp;{" "}
            <Link to="/" className="font-medium text-[#17365D] hover:underline">
              Back to Home
            </Link>
          </p>
        </footer>
      </div>
    </Page>
  );
}
