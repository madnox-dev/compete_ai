import { CheckCircle2, Download, FileJson, Sparkles } from "lucide-react";
import { buildMarkdownReport, downloadTextFile, formatMoney } from "../utils/validators";
import AnimatedList from "./reactbits/AnimatedList";
import SpotlightCard from "./reactbits/SpotlightCard";

export default function AiPlaybook({ bundle }) {
  const analysis = bundle?.analysis;
  const product = bundle?.product;
  if (!analysis) return null;

  const domain = product?.amazon_domain || "com";
  const topComps = Array.isArray(analysis.top_competitors) ? analysis.top_competitors : [];
  const recommendations = Array.isArray(analysis.recommendations) ? analysis.recommendations : [];
  const summaryLines = String(analysis.summary || "")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sky-400" />
          <h3 className="text-base font-semibold text-white">Gemini Strategy Playbook</h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-cursor-target
            onClick={() =>
              downloadTextFile(
                `compete-ai-${product?.asin || "report"}.md`,
                buildMarkdownReport(bundle),
                "text/markdown"
              )
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900 px-3 text-xs text-slate-200 transition hover:border-sky-400/40"
          >
            <Download className="h-3.5 w-3.5" /> Export Markdown
          </button>
          <button
            type="button"
            data-cursor-target
            onClick={() =>
              downloadTextFile(
                `compete-ai-${product?.asin || "report"}.json`,
                JSON.stringify(bundle, null, 2),
                "application/json"
              )
            }
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900 px-3 text-xs text-slate-200 transition hover:border-sky-400/40"
          >
            <FileJson className="h-3.5 w-3.5" /> Export JSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <SpotlightCard className="lg:col-span-7 p-5 sm:p-6">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Executive Summary
          </h4>
          {summaryLines.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {summaryLines.map((line, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-white/5 bg-slate-950/50 px-3.5 py-2.5 text-sm leading-snug text-slate-200"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2.5 text-sm text-slate-400">No summary available.</p>
          )}

          {topComps.length > 0 && (
            <div className="mt-6 space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Key Competitor Takeaways
              </h4>
              <AnimatedList
                items={topComps}
                className="space-y-2.5"
                renderItem={(comp) => (
                  <div className="rounded-xl border border-white/10 bg-slate-950/60 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <span className="font-mono text-xs text-sky-300">{comp.asin}</span>
                        <span className="mx-2 text-slate-600">•</span>
                        <span className="text-xs font-medium text-slate-200">
                          {comp.title || comp.asin}
                        </span>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-slate-300 shrink-0">
                        {formatMoney(comp.price, comp.currency || product?.currency, domain)}
                        {comp.rating !== null && comp.rating !== undefined ? ` • ${comp.rating} ★` : ""}
                      </span>
                    </div>

                    {Array.isArray(comp.key_points) && comp.key_points.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {comp.key_points.map((pt, i) => (
                          <span
                            key={i}
                            className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300"
                          >
                            {pt}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              />
            </div>
          )}
        </SpotlightCard>

        <SpotlightCard className="lg:col-span-5 p-5 sm:p-6" spotlightColor="rgba(16, 185, 129, 0.16)">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Actionable Recommendations
          </h4>
          {recommendations.length > 0 ? (
            <AnimatedList
              items={recommendations.map((text, idx) => ({ id: idx, text }))}
              className="mt-3 space-y-2.5"
              renderItem={(item) => (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/15 bg-emerald-950/20 p-3 text-sm text-slate-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="leading-snug">{item.text}</span>
                </div>
              )}
            />
          ) : (
            <p className="mt-3 text-sm text-slate-400">No recommendations generated.</p>
          )}
        </SpotlightCard>
      </div>
    </section>
  );
}
