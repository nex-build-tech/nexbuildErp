import { Link } from "react-router";
import {
  ArrowDownTrayIcon,
  MapPinIcon,
  CameraIcon,
  BuildingOffice2Icon,
  ClockIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";

const SCREENSHOTS = [
  { src: "/trushift/images/01-geofence.png", title: "Geofence & Live Map" },
  { src: "/trushift/images/02-selfie.png", title: "Watermarked Selfie Punch" },
  { src: "/trushift/images/03-timeline.png", title: "Today Timeline" },
  { src: "/trushift/images/04-multisite.png", title: "Multi-Site Support" },
  { src: "/trushift/images/05-history.png", title: "Attendance History" },
  { src: "/trushift/images/06-brand.png", title: "Built for Site Teams" },
];

export default function TrushiftLandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/trushift/images/logo.png"
              alt="TruShift Logo"
              className="size-9 rounded-xl object-cover shadow"
            />
            <div>
              <div className="font-bold text-base leading-tight text-white">TruShift</div>
              <div className="text-[11px] text-slate-400">by NexBuild ERP</div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link
              to="/trushift-app/privacy-policy"
              className="text-xs font-medium text-slate-300 hover:text-white transition"
            >
              Privacy Policy
            </Link>
            <a
              href="/trushift/trushift.apk"
              download="trushift.apk"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white shadow transition"
            >
              <ArrowDownTrayIcon className="size-4" />
              Download APK
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
              Android App • Direct APK Download
            </div>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
              GPS &amp; Selfie Attendance for Construction &amp; Site Teams
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Mark geofenced check-ins with watermarked selfies, track daily shift timelines,
              apply for leave, and submit regularization requests—all synced with NexBuild ERP.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="/trushift/trushift.apk"
                download="trushift.apk"
                className="inline-flex items-center gap-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-900/30 transition"
              >
                <ArrowDownTrayIcon className="size-5" />
                Download TruShift APK (88.6 MB)
              </a>

              <Link
                to="/trushift-app/privacy-policy"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 hover:border-slate-500 px-5 py-3.5 text-sm font-semibold text-slate-200 transition"
              >
                <ShieldCheckIcon className="size-4 text-emerald-400" />
                Privacy Policy
              </Link>
            </div>

            <p className="text-xs text-slate-400">
              Note: Since the app is not yet on Google Play Store, tap{" "}
              <strong className="text-slate-200">Download APK</strong> and allow{" "}
              <strong className="text-slate-200">Install from Unknown Sources</strong> on your Android phone if prompted.
            </p>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-3 shadow-2xl">
            <img
              src="/trushift/images/feature-graphic.png"
              alt="TruShift App Preview"
              className="w-full rounded-2xl object-cover"
            />
          </div>
        </section>

        {/* Key Features */}
        <section className="border-t border-slate-800/80 bg-slate-900/40">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-1.5">
              <MapPinIcon className="size-5 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Geofence Verified</h3>
              <p className="text-xs text-slate-400">Accurate GPS check-in within your assigned site radius.</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-1.5">
              <CameraIcon className="size-5 text-indigo-400" />
              <h3 className="text-sm font-bold text-white">Watermarked Selfie</h3>
              <p className="text-xs text-slate-400">Stamped automatically with site, GPS coordinates &amp; timestamp.</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-1.5">
              <BuildingOffice2Icon className="size-5 text-amber-400" />
              <h3 className="text-sm font-bold text-white">Multi-Site Support</h3>
              <p className="text-xs text-slate-400">Switch seamlessly between assigned project sites.</p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-1.5">
              <ClockIcon className="size-5 text-sky-400" />
              <h3 className="text-sm font-bold text-white">Leaves &amp; Regularize</h3>
              <p className="text-xs text-slate-400">View attendance history, apply leave, and request regularizations.</p>
            </div>
          </div>
        </section>

        {/* Screenshots */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">App Screenshots</h2>
            <a
              href="/trushift/trushift.apk"
              download="trushift.apk"
              className="text-xs font-semibold text-emerald-400 hover:underline"
            >
              Download trushift.apk →
            </a>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {SCREENSHOTS.map((item) => (
              <div
                key={item.src}
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-2 space-y-2"
              >
                <img
                  src={item.src}
                  alt={item.title}
                  className="w-full rounded-xl object-cover"
                  loading="lazy"
                />
                <div className="text-[11px] font-semibold text-slate-300 text-center pb-1">
                  {item.title}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-400">
        <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>
            © {new Date().getFullYear()} TruShift • Powered by{" "}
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
            <a
              href="https://nex-build.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-200"
            >
              nex-build.com
            </a>
            <Link to="/trushift-app/privacy-policy" className="hover:text-slate-200">
              Privacy Policy
            </Link>
            <a href="/trushift/trushift.apk" download="trushift.apk" className="hover:text-slate-200">
              Download APK
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
