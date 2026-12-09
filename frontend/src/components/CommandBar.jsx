import { Search, Sparkles } from "lucide-react";
import { DOMAIN_OPTIONS } from "../utils/validators";
import StarBorder from "./reactbits/StarBorder";

const SAMPLE_ASINS = [
  { label: "Echo Dot", asin: "B09B8V1LZ3", domain: "com" },
  { label: "Sony WH-1000XM5", asin: "B09XS7JWHH", domain: "com" },
  { label: "Samsung A36 5G", asin: "B0HJ255RGS", domain: "in" },
];

export default function CommandBar({
  rawAsin,
  onAsinChange,
  domain,
  onDomainChange,
  geo,
  onGeoChange,
  maxCompetitors,
  onMaxCompetitorsChange,
  forceRefresh,
  onForceRefreshChange,
  isLoading,
  validationError,
  onSubmit,
  onSelectSample,
}) {
  return (
    <div className="space-y-3">
      <StarBorder innerClassName="p-3 sm:p-4">
        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-3 lg:flex-row lg:items-center"
          noValidate
        >
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={rawAsin}
              onChange={(e) => onAsinChange(e.target.value)}
              placeholder="Enter ASIN (e.g. B0CXSE23DW) or paste an Amazon product URL..."
              disabled={isLoading}
              aria-label="Amazon ASIN or URL"
              className="h-11 w-full rounded-xl border border-white/10 bg-slate-900/90 pl-10 pr-4 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
            <select
              value={domain}
              onChange={(e) => onDomainChange(e.target.value)}
              disabled={isLoading}
              aria-label="Amazon Marketplace Domain"
              className="h-11 w-full sm:w-40 shrink-0 rounded-xl border border-white/10 bg-slate-900/90 px-3 text-sm text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60"
            >
              {DOMAIN_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-slate-900 text-slate-100">
                  [{opt.flag}] {opt.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={geo}
              onChange={(e) => onGeoChange(e.target.value)}
              placeholder="Zip (optional)"
              disabled={isLoading}
              maxLength={12}
              aria-label="Zip or Postal Code"
              className="h-11 w-full sm:w-32 shrink-0 rounded-xl border border-white/10 bg-slate-900/90 px-3 text-sm font-mono text-slate-100 placeholder-slate-500 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60"
            />

            <select
              value={maxCompetitors}
              onChange={(e) => onMaxCompetitorsChange(Number(e.target.value))}
              disabled={isLoading}
              aria-label="Competitor Count"
              className="h-11 w-full sm:w-32 shrink-0 rounded-xl border border-white/10 bg-slate-900/90 px-3 text-sm tabular-nums text-slate-100 outline-none transition focus:border-sky-400/60 focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60"
            >
              {[3, 5, 8].map((n) => (
                <option key={n} value={n} className="bg-slate-900 text-slate-100">
                  Top {n} comps
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={isLoading}
              data-cursor-target
              className="col-span-2 sm:col-span-1 inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-5 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {isLoading ? "Analyzing..." : "Analyze"}
            </button>
          </div>
        </form>
      </StarBorder>

      <div className="flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500">Quick examples:</span>
          {SAMPLE_ASINS.map((sample) => (
            <button
              key={sample.asin}
              type="button"
              disabled={isLoading}
              data-cursor-target
              onClick={() => onSelectSample(sample)}
              className="rounded-lg border border-white/10 bg-slate-900/60 px-2.5 py-1 text-slate-300 transition hover:border-sky-400/40 hover:text-white disabled:opacity-50"
            >
              {sample.label} <span className="font-mono text-slate-500">({sample.asin})</span>
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-slate-400 select-none">
          <input
            type="checkbox"
            checked={forceRefresh}
            onChange={(e) => onForceRefreshChange(e.target.checked)}
            disabled={isLoading}
            className="h-3.5 w-3.5 rounded border-white/20 bg-slate-900 text-sky-500 focus:ring-sky-500/30"
          />
          <span>Bypass cache (live scrape)</span>
        </label>
      </div>

      {validationError && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200">
          {validationError}
        </p>
      )}
    </div>
  );
}
