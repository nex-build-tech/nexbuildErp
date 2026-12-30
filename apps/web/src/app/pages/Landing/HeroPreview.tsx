import { useState } from "react";
import {
  BuildingOffice2Icon,
  ClipboardDocumentCheckIcon,
  CurrencyRupeeIcon,
  CheckCircleIcon,
  WrenchScrewdriverIcon,
} from "@heroicons/react/24/outline";

type PreviewTab = "construction" | "mep" | "realty" | "billing";

const TABS: { id: PreviewTab; label: string }[] = [
  { id: "construction", label: "Site & BOQ" },
  { id: "mep", label: "MEP Ops" },
  { id: "realty", label: "Unit Grid" },
  { id: "billing", label: "RA Bills" },
];

export function HeroPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>("construction");

  return (
    <div className="relative rounded-2xl border border-white/15 bg-[#0D1C30]/90 p-5 shadow-2xl backdrop-blur-md">
      {/* Top Window Chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#E8A33D]/90" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
          <span className="ml-2 text-xs font-medium text-[#AFC0D4]">
            nexbuild.erp — Live Workspace
          </span>
        </div>

        <div className="flex flex-wrap rounded-lg bg-white/5 p-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                activeTab === tab.id
                  ? "bg-[#E8A33D] text-[#12263F] shadow-sm"
                  : "text-[#AFC0D4] hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "construction" && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#AFC0D4]">
                Active Indents
              </p>
              <p className="mt-1 text-xl font-bold text-white">24</p>
              <p className="mt-0.5 text-[11px] text-emerald-400">6 urgent POs ready</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#AFC0D4]">
                Stock Value
              </p>
              <p className="mt-1 text-xl font-bold text-white">₹1.84 Cr</p>
              <p className="mt-0.5 text-[11px] text-[#E8A33D]">Moving weighted avg</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#AFC0D4]">
                Today&apos;s Labour
              </p>
              <p className="mt-1 text-xl font-bold text-white">186</p>
              <p className="mt-0.5 text-[11px] text-sky-300">DPR synced at 18:00</p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium text-white">
                <ClipboardDocumentCheckIcon className="h-4 w-4 text-[#E8A33D]" />
                BOQ Budget vs Actual Consumption
              </span>
              <span className="text-[#AFC0D4]">Tower A • Slab 11</span>
            </div>
            <div className="mt-3 space-y-2.5">
              {[
                { name: "TMT Steel Fe-550D", pct: 78, status: "Within BOQ" },
                { name: "OPC 53 Grade Cement", pct: 64, status: "Optimal" },
                { name: "RMC M40 Concrete", pct: 91, status: "Near Cap" },
              ].map((item) => (
                <div key={item.name}>
                  <div className="flex justify-between text-xs">
                    <span className="text-[#AFC0D4]">{item.name}</span>
                    <span className="font-medium text-white">
                      {item.pct}% <span className="text-[11px] text-[#E8A33D]">({item.status})</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E8A33D] to-amber-300"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "mep" && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#AFC0D4]">
                Submittals
              </p>
              <p className="mt-1 text-xl font-bold text-white">18</p>
              <p className="mt-0.5 text-[11px] text-[#E8A33D]">4 pending review</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#AFC0D4]">
                Active Packages
              </p>
              <p className="mt-1 text-xl font-bold text-white">4</p>
              <p className="mt-0.5 text-[11px] text-sky-300">HVAC, Elec, Plmb, Fire</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#AFC0D4]">
                Open Snags
              </p>
              <p className="mt-1 text-xl font-bold text-white">7</p>
              <p className="mt-0.5 text-[11px] text-emerald-400">12 closed this week</p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-medium text-white">
                <WrenchScrewdriverIcon className="h-4 w-4 text-[#E8A33D]" />
                MEP Package Completion
              </span>
              <span className="text-[#AFC0D4]">Tower A • Floors 1–12</span>
            </div>
            <div className="mt-3 space-y-2.5">
              {[
                { name: "Electrical & Conduit First Fix", pct: 84, status: "On Track" },
                { name: "Plumbing & Drainage Risers", pct: 76, status: "Pressure Test" },
                { name: "HVAC Ducting & Fire Fighting", pct: 58, status: "Rough-In" },
              ].map((item) => (
                <div key={item.name}>
                  <div className="flex justify-between text-xs">
                    <span className="text-[#AFC0D4]">{item.name}</span>
                    <span className="font-medium text-white">
                      {item.pct}% <span className="text-[11px] text-[#E8A33D]">({item.status})</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#E8A33D] to-amber-300"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "realty" && (
        <div className="mt-4 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <BuildingOffice2Icon className="h-5 w-5 text-[#E8A33D]" />
              <div>
                <p className="text-sm font-semibold text-white">Wing B — Stacking Plan</p>
                <p className="text-xs text-[#AFC0D4]">Floors 8–12 • Live Inventory</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#AFC0D4]">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Available
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#E8A33D]" /> Booked
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-slate-500" /> Sold
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { unit: "1201", status: "sold" },
              { unit: "1202", status: "avail" },
              { unit: "1203", status: "booked" },
              { unit: "1204", status: "avail" },
              { unit: "1101", status: "sold" },
              { unit: "1102", status: "booked" },
              { unit: "1103", status: "sold" },
              { unit: "1104", status: "avail" },
              { unit: "1001", status: "sold" },
              { unit: "1002", status: "sold" },
              { unit: "1003", status: "booked" },
              { unit: "1004", status: "sold" },
            ].map((u) => (
              <div
                key={u.unit}
                className={`rounded-lg border px-3 py-2.5 text-center text-xs font-semibold ${
                  u.status === "avail"
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                    : u.status === "booked"
                      ? "border-[#E8A33D]/50 bg-[#E8A33D]/20 text-amber-200"
                      : "border-white/10 bg-white/5 text-slate-400"
                }`}
              >
                Flat {u.unit}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "billing" && (
        <div className="mt-4 space-y-3">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CurrencyRupeeIcon className="h-5 w-5 text-[#E8A33D]" />
                <div>
                  <p className="text-sm font-semibold text-white">RA Bill #RA-2026-042</p>
                  <p className="text-xs text-[#AFC0D4]">RCC Contractor • Tower A</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <CheckCircleIcon className="h-3.5 w-3.5" /> Certified
              </span>
            </div>

            <div className="mt-4 space-y-2 border-t border-white/10 pt-3 text-xs">
              <div className="flex justify-between text-[#AFC0D4]">
                <span>Gross Certified MB Value</span>
                <span className="font-medium text-white">₹42,50,000</span>
              </div>
              <div className="flex justify-between text-[#AFC0D4]">
                <span>Less: 5% DLP Retention Reserve</span>
                <span className="text-amber-300">- ₹2,12,500</span>
              </div>
              <div className="flex justify-between text-[#AFC0D4]">
                <span>Less: Section 194C TDS (2%)</span>
                <span className="text-amber-300">- ₹85,000</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-semibold text-white">
                <span>Net Payable</span>
                <span className="text-[#E8A33D]">₹39,52,500</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
