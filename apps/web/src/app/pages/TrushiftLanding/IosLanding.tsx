import { useState } from "react";
import { Link } from "react-router";
import {
  MapPinIcon,
  CameraIcon,
  ClockIcon,
  BuildingOffice2Icon,
  ShieldCheckIcon,
  DevicePhoneMobileIcon,
  EnvelopeIcon,
  PhoneIcon,
  GlobeAltIcon,
  XMarkIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";

const IOS_SCREENSHOTS = [
  {
    src: "/trushift/ios/01-geofence.jpg",
    title: "Site Geofence Check-In",
    caption: "Live 200 m GPS verification before punch-in",
  },
  {
    src: "/trushift/ios/02-selfie.jpg",
    title: "Watermarked Selfie Stamp",
    caption: "Front-camera capture stamped with GPS & time",
  },
  {
    src: "/trushift/ios/03-receipt.jpg",
    title: "Verified Punch Receipt",
    caption: "Instant audit summary synced with HR",
  },
  {
    src: "/trushift/ios/04-timeline.jpg",
    title: "Daily Shift Timeline",
    caption: "Live hours worked, sessions & breaks",
  },
  {
    src: "/trushift/ios/05-history.jpg",
    title: "Monthly Calendar",
    caption: "Present, late & half-day shift breakdown",
  },
  {
    src: "/trushift/ios/06-sites.jpg",
    title: "Sites, Leaves & Settings",
    caption: "Assigned sites, Flexible GPS & leave balances",
  },
];

const FAQS = [
  {
    q: "How do I sign in to TrueShift Attendance on my iPhone?",
    a: "Enter your organization workspace identifier (for example, your company slug), username, and password provided by your HR or Site Administrator. If your organization uses a dedicated server, expand Server Settings on the sign-in screen.",
  },
  {
    q: "Why does the app ask for Camera and Location permissions?",
    a: "Location ('While Using the App' with Precise Location enabled) verifies you are within your assigned work site radius during punch-in/out. Camera captures your live check-in selfie. TrueShift never tracks your location in the background.",
  },
  {
    q: "Can remote staff or reviewers check in outside a site boundary?",
    a: "Yes. When an administrator sets an employee's attendance policy to Flexible GPS in the NexBuild ERP portal, the iPhone app permits verified selfie check-ins remotely while recording exact GPS coordinates honestly.",
  },
  {
    q: "How do I reset my password or delete my account?",
    a: "You can request a password reset through your organization administrator, or initiate self-service account deletion anytime inside the app under Profile → Delete Account.",
  },
];

export default function TrushiftIosLandingPage() {
  const [previewImg, setPreviewImg] = useState<{ src: string; title: string } | null>(null);

  return (
    <div className="min-h-screen bg-[#091526] text-slate-100 flex flex-col">
      {/* Top Navigation */}
      <header className="border-b border-white/10 bg-[#091526]/90 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/trushift/images/logo.png"
              alt="TrueShift Icon"
              className="size-9 rounded-xl object-cover shadow ring-1 ring-amber-400/30"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base leading-tight text-white tracking-tight">
                  TrueShift Attendance
                </span>
                <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-400/25">
                  iOS
                </span>
              </div>
              <div className="text-[11px] text-slate-400">by NexBuild ERP</div>
            </div>
          </div>

          <nav className="flex items-center gap-4 sm:gap-6">
            <a
              href="#features"
              className="hidden sm:inline text-xs font-medium text-slate-300 hover:text-white transition"
            >
              Features
            </a>
            <a
              href="#screenshots"
              className="hidden sm:inline text-xs font-medium text-slate-300 hover:text-white transition"
            >
              Screenshots
            </a>
            <a
              href="#support"
              className="text-xs font-medium text-slate-300 hover:text-white transition"
            >
              Support
            </a>
            <Link
              to="/trushift-app/ios/privacy-policy"
              className="text-xs font-medium text-slate-300 hover:text-white transition"
            >
              Privacy Policy
            </Link>
            <a
              href="mailto:nexbuildtechnologies@gmail.com?subject=TrueShift%20iOS%20App%20Support"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow transition"
            >
              <EnvelopeIcon className="size-4" />
              <span className="hidden sm:inline">Get Help</span>
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-300">
                <DevicePhoneMobileIcon className="size-4" />
                Built for iPhone • iOS 15.0 or later
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.08]">
                Real hours.{" "}
                <span className="text-[#F5A524]">Real shifts.</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                TrueShift Attendance brings GPS-geofenced check-ins, watermarked selfie verification,
                live shift timelines, and leave management to your iPhone—fully synchronized with your
                organization&rsquo;s NexBuild ERP workspace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#support"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#F5A524] hover:bg-amber-400 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-900/20 transition"
                >
                  iPhone Setup &amp; Support
                </a>

                <Link
                  to="/trushift-app/ios/privacy-policy"
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 hover:border-slate-500 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-200 transition"
                >
                  <ShieldCheckIcon className="size-4 text-emerald-400" />
                  Privacy Policy
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircleIcon className="size-4 text-emerald-400" />
                  Official Apple App Store Edition
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircleIcon className="size-4 text-emerald-400" />
                  Zero Background Tracking
                </span>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-3xl border border-white/10 bg-slate-900/70 p-2 sm:p-3 shadow-2xl">
                <img
                  src="/trushift/ios/hero-banner.jpg"
                  alt="TrueShift Attendance on iPhone"
                  className="w-full rounded-2xl object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Key Features */}
        <section id="features" className="bg-slate-900/40 border-b border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                Built for Field &amp; Site Attendance
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Every check-in verifies location, identity, and timestamp without manual registers.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-2">
                <MapPinIcon className="size-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Geofence Verified</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Verifies live distance inside your assigned site perimeter, with admin-controlled
                  Flexible GPS when remote check-in is authorized.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-2">
                <CameraIcon className="size-5 text-amber-400" />
                <h3 className="text-sm font-bold text-white">Watermarked Selfie</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Front-camera verification stamps site name, GPS coordinates, and timestamp directly
                  onto the attendance photo.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-2">
                <ClockIcon className="size-5 text-sky-400" />
                <h3 className="text-sm font-bold text-white">Live Shift Timeline</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Monitor daily worked hours, break intervals, active sessions, and monthly calendar
                  attendance logs in real time.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-5 space-y-2">
                <BuildingOffice2Icon className="size-5 text-indigo-400" />
                <h3 className="text-sm font-bold text-white">Leaves &amp; Multi-Site</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Switch across assigned project sites, check leave balances, submit leave
                  applications, and track approvals.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* iPhone Screenshots Gallery */}
        <section id="screenshots" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                iPhone App Preview
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                Tap any screenshot to view full size.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {IOS_SCREENSHOTS.map((item) => (
              <button
                key={item.src}
                type="button"
                onClick={() => setPreviewImg({ src: item.src, title: item.title })}
                className="text-left group rounded-2xl border border-white/10 bg-slate-900/70 hover:border-amber-400/40 p-2 space-y-2 transition"
              >
                <div className="overflow-hidden rounded-xl">
                  <img
                    src={item.src}
                    alt={item.title}
                    className="w-full rounded-xl object-cover group-hover:scale-[1.02] transition duration-200"
                    loading="lazy"
                  />
                </div>
                <div className="px-1 pb-1">
                  <div className="text-xs font-bold text-slate-200 leading-snug">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                    {item.caption}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Dedicated App Support & Setup Help (Apple Review Support URL Requirement) */}
        <section id="support" className="border-t border-white/10 bg-slate-900/50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Contact Support Card */}
              <div className="lg:col-span-5 rounded-3xl border border-white/10 bg-[#0D1E36] p-6 sm:p-7 space-y-5">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    TrueShift iOS Support
                  </div>
                  <h2 className="text-xl font-extrabold text-white mt-1">
                    Need help signing in or configuring a site?
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                    TrueShift accounts are provisioned by your organization administrator inside
                    NexBuild ERP. Reach our technical support team directly for login help, geofence
                    troubleshooting, or privacy/data inquiries.
                  </p>
                </div>

                <div className="space-y-3 text-sm">
                  <a
                    href="mailto:nexbuildtechnologies@gmail.com?subject=TrueShift%20iOS%20Support"
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-3 transition"
                  >
                    <EnvelopeIcon className="size-5 text-amber-400 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-400">Primary Support Email</div>
                      <div className="font-semibold text-white">nexbuildtechnologies@gmail.com</div>
                    </div>
                  </a>

                  <a
                    href="mailto:support@nexbuilderp.com?subject=TrueShift%20iOS%20Support"
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-3 transition"
                  >
                    <EnvelopeIcon className="size-5 text-sky-400 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-400">ERP Helpdesk</div>
                      <div className="font-semibold text-white">support@nexbuilderp.com</div>
                    </div>
                  </a>

                  <a
                    href="tel:+919987470854"
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-3 transition"
                  >
                    <PhoneIcon className="size-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-400">Support Line (Mon–Sat, 9:30 AM – 6:30 PM IST)</div>
                      <div className="font-semibold text-white">+91 99874 70854</div>
                    </div>
                  </a>

                  <a
                    href="https://nex-build.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-3 transition"
                  >
                    <GlobeAltIcon className="size-5 text-indigo-400 shrink-0" />
                    <div>
                      <div className="text-xs text-slate-400">Developer Website</div>
                      <div className="font-semibold text-white">https://nex-build.com</div>
                    </div>
                  </a>
                </div>
              </div>

              {/* FAQs */}
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    Frequently Asked Questions (iPhone)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Quick answers for employees, site managers, and HR administrators.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3.5">
                  {FAQS.map((item) => (
                    <div
                      key={item.q}
                      className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 sm:p-5 space-y-1.5"
                    >
                      <h4 className="text-sm font-bold text-white">{item.q}</h4>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.a}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Lightbox Preview Modal */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div
            className="relative max-w-sm w-full bg-slate-900 border border-white/15 rounded-3xl p-3 space-y-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2 pt-1">
              <span className="text-sm font-bold text-white">{previewImg.title}</span>
              <button
                type="button"
                onClick={() => setPreviewImg(null)}
                className="rounded-full p-1 text-slate-400 hover:text-white hover:bg-white/10"
                aria-label="Close preview"
              >
                <XMarkIcon className="size-5" />
              </button>
            </div>
            <img
              src={previewImg.src}
              alt={previewImg.title}
              className="w-full rounded-2xl object-contain max-h-[80vh]"
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-white/10 py-6 text-center text-xs text-slate-400">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>
            © {new Date().getFullYear()} TrueShift • Powered by{" "}
            <a
              href="https://nex-build.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-200 hover:underline"
            >
              NexBuild Technologies
            </a>
          </span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <a href="mailto:nexbuildtechnologies@gmail.com" className="hover:text-slate-200">
              nexbuildtechnologies@gmail.com
            </a>
            <a href="tel:+919987470854" className="hover:text-slate-200">
              +919987470854
            </a>
            <a href="#support" className="hover:text-slate-200">
              Support
            </a>
            <Link to="/trushift-app/ios/privacy-policy" className="hover:text-slate-200">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
