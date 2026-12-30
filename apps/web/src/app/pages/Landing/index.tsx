import { FormEvent, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRightIcon,
  Bars3Icon,
  CheckCircleIcon,
  ShieldCheckIcon,
  SparklesIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";

import { Page } from "@/components/shared/Page";
import { useTenantBootstrap } from "@/app/contexts/tenant/context";
import NexBuildHorizontal from "@/assets/nexbuild-horizontal.svg?react";
import NexBuildHorizontalWhite from "@/assets/nexbuild-horizontal-white.svg?react";
import { HeroPreview } from "./HeroPreview";
import { Select } from "@/components/ui";
import axios from "@/utils/axios";
import {
  ENGINE_TABS,
  LIFECYCLE_STEPS,
  PLATFORM_METRICS,
  ROLE_WORKSPACES,
  type EngineTab,
} from "./data";

const NAV_LINKS = [
  { label: "Platform", href: "#platform" },
  { label: "Lifecycle", href: "#lifecycle" },
  { label: "Workspaces", href: "#workspaces" },
  { label: "Book Demo", href: "#demo" },
];

export default function LandingPage() {
  const { tenantConfig } = useTenantBootstrap();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const tenantLogoSrc =
    tenantConfig?.logoUrl && tenantConfig.logoUrl !== "/assets/kings-logo.svg"
      ? tenantConfig.logoUrl
      : tenantConfig?.faviconUrl && tenantConfig.faviconUrl !== "/assets/kings-logo.svg"
        ? tenantConfig.faviconUrl
        : null;
  const [activeEngine, setActiveEngine] = useState<EngineTab["id"]>("construction");
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [formState, setFormState] = useState({
    name: "",
    company: "",
    contact: "",
    focus: "All (Construction, MEP & Realty)",
  });

  const currentEngine =
    ENGINE_TABS.find((tab) => tab.id === activeEngine) ?? ENGINE_TABS[0];

  const handleDemoSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formState.name.trim() || !formState.contact.trim() || demoSubmitting) return;
    setDemoSubmitting(true);
    setDemoError(null);
    try {
      await axios.post("/public/demo-requests", {
        name: formState.name.trim(),
        company: formState.company.trim() || undefined,
        contact: formState.contact.trim(),
        focus: formState.focus,
        source: "nexbuild_landing",
      });
      setDemoSubmitted(true);
    } catch {
      setDemoError("Unable to submit right now. Please email nexbuildtechnologies@gmail.com or call +919987470854.");
    } finally {
      setDemoSubmitting(false);
    }
  };

  return (
    <Page title="NexBuild ERP • Construction, MEP & Realty SaaS Platform">
      <div className="min-h-screen bg-[#F8FAFC] text-[#12263F] antialiased selection:bg-[#E8A33D]/30 selection:text-[#12263F]">
        {/* Sticky Navigation */}
        <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
            <a href="#top" className="flex items-center gap-3 focus:outline-none">
              <NexBuildHorizontal className="h-9 w-auto sm:h-10" />
              {tenantLogoSrc && (
                <>
                  <span className="h-6 w-px bg-slate-200" />
                  <img
                    src={tenantLogoSrc}
                    alt={tenantConfig?.name || "Workspace"}
                    className="h-8 w-auto max-w-[120px] object-contain"
                  />
                </>
              )}
            </a>

            <nav className="hidden items-center gap-8 md:flex">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="text-sm font-medium text-[#5B6B7F] transition hover:text-[#12263F]"
                >
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="hidden items-center gap-3 md:flex">
              <a
                href="#demo"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8A33D] px-4 py-2 text-sm font-semibold text-[#12263F] shadow-sm transition hover:bg-[#d9932c]"
              >
                Book a Demo
                <ArrowRightIcon className="h-4 w-4" />
              </a>
            </div>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="rounded-lg p-2 text-[#12263F] hover:bg-slate-100 md:hidden"
            >
              {mobileMenuOpen ? (
                <XMarkIcon className="h-6 w-6" />
              ) : (
                <Bars3Icon className="h-6 w-6" />
              )}
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
              <div className="flex flex-col gap-3">
                {NAV_LINKS.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium text-[#5B6B7F] hover:bg-slate-50 hover:text-[#12263F]"
                  >
                    {link.label}
                  </a>
                ))}
                <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
                  <a
                    href="#demo"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-[#E8A33D] px-4 py-2.5 text-center text-sm font-semibold text-[#12263F]"
                  >
                    Book a Demo
                  </a>
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Hero Section */}
        <section
          id="top"
          className="relative overflow-hidden bg-[#12263F] text-white"
        >
          {/* Architectural Grid Backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
              backgroundSize: "44px 44px",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-[#E8A33D]/20 blur-3xl"
          />

          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E8A33D]/40 bg-[#E8A33D]/10 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-[#E8A33D]">
                <SparklesIcon className="h-4 w-4" />
                SOFTWARE FOR CONSTRUCTION, MEP &amp; REAL ESTATE
              </div>

              <h1
                className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]"
                style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
              >
                One Unified Software for{" "}
                <span className="text-[#E8A33D]">Construction</span>,{" "}
                <span className="text-[#E8A33D]">MEP</span> &amp;{" "}
                <span className="text-[#E8A33D]">Realty</span>.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#AFC0D4] sm:text-lg">
                We provide ERP software that connects civil &amp; MEP
                construction — procurement, store GRNs, HVAC/electrical/plumbing
                packages, BOQ tracking, and RA billing (with 194C TDS &amp; 5%
                DLP) — directly with your pre-sales CRM, unit stacking plans,
                and RERA milestone demands.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#demo"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#E8A33D] px-6 py-3.5 text-sm font-bold text-[#12263F] shadow-lg shadow-[#E8A33D]/20 transition hover:bg-[#efb254]"
                >
                  Book a Demo
                  <ArrowRightIcon className="h-4 w-4" />
                </a>
                <a
                  href="#platform"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  Explore Modules
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#AFC0D4]">
                <span className="flex items-center gap-1.5">
                  <CheckCircleIcon className="h-4 w-4 text-[#E8A33D]" />
                  GST &amp; Section 194C Ready
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircleIcon className="h-4 w-4 text-[#E8A33D]" />
                  Tally Prime XML Export
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircleIcon className="h-4 w-4 text-[#E8A33D]" />
                  Multi-Tenant SaaS Isolation
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroPreview />
            </div>
          </div>
        </section>

        {/* Metrics & Trust Strip */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-4 lg:px-8">
            {PLATFORM_METRICS.map((metric) => (
              <div key={metric.label} className="border-l-2 border-[#E8A33D] pl-4">
                <p
                  className="text-2xl font-bold text-[#12263F] sm:text-3xl"
                  style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
                >
                  {metric.value}
                </p>
                <p className="mt-1 text-sm font-semibold text-[#12263F]">
                  {metric.label}
                </p>
                <p className="mt-0.5 text-xs text-[#5B6B7F]">{metric.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Multi-Engine Platform Showcase */}
        <section id="platform" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-6">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#E8A33D]">
                {currentEngine.eyebrow}
              </p>
              <h2
                className="mt-2 text-3xl font-bold tracking-tight text-[#12263F] sm:text-4xl"
                style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
              >
                {currentEngine.headline}
              </h2>
              <p className="mt-3 text-base text-[#5B6B7F]">
                {currentEngine.summary}
              </p>
            </div>

            {/* Engine Switcher Tabs */}
            <div>
              <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
                {ENGINE_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveEngine(tab.id)}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                      activeEngine === tab.id
                        ? "bg-[#12263F] text-white shadow-sm"
                        : "text-[#5B6B7F] hover:text-[#12263F]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {currentEngine.features.map((feat) => (
              <div
                key={feat.title}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-[#E8A33D]/60 hover:shadow-md"
              >
                <span className="inline-block rounded-md bg-[#12263F]/5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#12263F]">
                  {feat.tag}
                </span>
                <h3
                  className="mt-4 text-lg font-bold text-[#12263F]"
                  style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
                >
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#5B6B7F]">
                  {feat.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Lifecycle Pipeline */}
        <section id="lifecycle" className="bg-[#12263F] py-20 text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#E8A33D]">
                END-TO-END WORKFLOW
              </p>
              <h2
                className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl"
                style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
              >
                From excavation and MEP fit-out to customer possession — zero data silos.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {LIFECYCLE_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="relative rounded-2xl border border-white/10 bg-white/5 p-6"
                >
                  <span
                    className="text-3xl font-bold text-[#E8A33D]"
                    style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
                  >
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#AFC0D4]">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Role-Based Workspaces */}
        <section id="workspaces" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-[#E8A33D]">
              ROLE-BASED ACCESS CONTROL
            </p>
            <h2
              className="mt-2 text-3xl font-bold tracking-tight text-[#12263F] sm:text-4xl"
              style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
            >
              Every stakeholder gets their own focused workspace.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-base text-[#5B6B7F]">
              Granular permissions ensure civil &amp; MEP engineers, procurement
              officers, sales executives, channel partners, and directors see
              exactly what they need.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {ROLE_WORKSPACES.map((ws) => (
              <div
                key={ws.role}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-[#b87616]">
                    <ShieldCheckIcon className="h-3.5 w-3.5" />
                    {ws.badge}
                  </span>
                  <h3
                    className="mt-4 text-lg font-bold text-[#12263F]"
                    style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
                  >
                    {ws.role}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#5B6B7F]">
                    {ws.summary}
                  </p>
                </div>
                <a
                  href="#demo"
                  className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#12263F] hover:text-[#b87616]"
                >
                  Request walkthrough
                  <ArrowRightIcon className="h-4 w-4" />
                </a>
              </div>
            ))}
          </div>
        </section>

        {/* Demo Request & Live Sandbox CTA */}
        <section id="demo" className="border-t border-slate-200 bg-white py-20">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            <div className="lg:col-span-6">
              <p className="text-xs font-bold uppercase tracking-widest text-[#E8A33D]">
                GET STARTED WITH NEXBUILD ERP
              </p>
              <h2
                className="mt-2 text-3xl font-bold tracking-tight text-[#12263F] sm:text-4xl"
                style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
              >
                Ready to unify your construction, MEP &amp; sales workflows?
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#5B6B7F]">
                Schedule a guided walkthrough of our software tailored to your
                civil projects, MEP contracting packages, procurement workflows,
                and realty sales pipeline.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <a
                  href="#platform"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#12263F] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1b3556]"
                >
                  Explore Modules
                  <ArrowRightIcon className="h-4 w-4 text-[#E8A33D]" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 shadow-sm sm:p-8">
                {demoSubmitted ? (
                  <div className="py-8 text-center">
                    <CheckCircleIcon className="mx-auto h-12 w-12 text-emerald-600" />
                    <h3
                      className="mt-4 text-xl font-bold text-[#12263F]"
                      style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
                    >
                      Demo Request Received
                    </h3>
                    <p className="mt-2 text-sm text-[#5B6B7F]">
                      Thank you, {formState.name}. Our NexBuild implementation
                      team will reach out on {formState.contact} shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDemoSubmitted(false);
                        setFormState({
                          name: "",
                          company: "",
                          contact: "",
                          focus: "All (Construction, MEP & Realty)",
                        });
                      }}
                      className="mt-6 text-sm font-semibold text-[#12263F] underline underline-offset-4"
                    >
                      Submit another request
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleDemoSubmit} className="space-y-4">
                    <h3
                      className="text-lg font-bold text-[#12263F]"
                      style={{ fontFamily: "'Space Grotesk', Inter, sans-serif" }}
                    >
                      Book a Personalized Walkthrough
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#12263F]">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={formState.name}
                          onChange={(e) =>
                            setFormState({ ...formState, name: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#12263F] focus:border-[#12263F] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#12263F]">
                          Company / Developer Name
                        </label>
                        <input
                          type="text"
                          value={formState.company}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              company: e.target.value,
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#12263F] focus:border-[#12263F] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#12263F]">
                          Work Email or Phone *
                        </label>
                        <input
                          type="text"
                          required
                          value={formState.contact}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              contact: e.target.value,
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#12263F] focus:border-[#12263F] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#12263F]">
                          Primary Focus
                        </label>
                        <Select
                          value={formState.focus}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              focus: e.target.value,
                            })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#12263F] focus:border-[#12263F] focus:outline-none"
                        >
                          <option>All (Construction, MEP &amp; Realty)</option>
                          <option>Construction Procurement &amp; Billing</option>
                          <option>MEP Construction &amp; Contracting</option>
                          <option>Realty Sales &amp; Post-Sales CRM</option>
                          <option>Multi-Tenant Enterprise SaaS</option>
                        </Select>
                      </div>
                    </div>

                    {demoError && (
                      <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {demoError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={demoSubmitting}
                      className="w-full rounded-xl bg-[#E8A33D] px-5 py-3 text-sm font-bold text-[#12263F] shadow-sm transition hover:bg-[#d9932c] disabled:opacity-60"
                    >
                      {demoSubmitting ? "Submitting..." : "Request Demo"}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="bg-[#0D1C30] text-[#AFC0D4]">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div>
              <NexBuildHorizontalWhite className="h-9 w-auto" />
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#AFC0D4]">
                Enterprise Multi-Tenant SaaS ERP Software for Construction
                Operations, MEP Contracting, Procurement, Contractor Billing
                &amp; Realty Sales.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
              <a href="#platform" className="hover:text-white">
                Platform
              </a>
              <a href="#lifecycle" className="hover:text-white">
                Lifecycle
              </a>
              <a href="#workspaces" className="hover:text-white">
                Workspaces
              </a>
              <a href="#demo" className="text-[#E8A33D] hover:underline">
                Book a Demo
              </a>
              <Link to="/privacy-policy" className="hover:text-white">
                Privacy Policy
              </Link>
            </div>
          </div>
          <div className="border-t border-white/10">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-[#AFC0D4]/80 sm:flex-row sm:px-6 lg:px-8">
              <p>
                © {new Date().getFullYear()} NexBuild ERP • Powered by{" "}
                <a
                  href="https://nex-build.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white hover:underline"
                >
                  NexBuild Technologies
                </a>
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <a href="mailto:nexbuildtechnologies@gmail.com" className="hover:text-white">
                  nexbuildtechnologies@gmail.com
                </a>
                <a href="tel:+919987470854" className="hover:text-white">
                  +919987470854
                </a>
                <a
                  href="https://nex-build.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white"
                >
                  nex-build.com
                </a>
              </div>
              <p>GST • Section 194C TDS • RERA Compliant • Tally Prime XML</p>
            </div>
          </div>
        </footer>
      </div>
    </Page>
  );
}
