import { Check, Loader2 } from "lucide-react";
import { motion } from "motion/react";

const STAGES = [
  { id: "scraping_product", label: "Target Scrape" },
  { id: "searching_competitors", label: "Competitor Search" },
  { id: "scraping_competitors", label: "Competitor Details" },
  { id: "analyzing", label: "Strategy Summary" },
];

function getStageIndex(step) {
  if (step === "completed") return STAGES.length;
  const idx = STAGES.findIndex((s) => s.id === step);
  return idx === -1 ? 0 : idx;
}

export default function Stepper({ step = "scraping_product", message = "", progress = 0 }) {
  const currentIdx = getStageIndex(step);
  const pct = Math.round(Math.max(0, Math.min(1, progress || 0)) * 100);

  return (
    <div className="rounded-2xl border border-sky-500/20 bg-slate-900/80 p-5 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
          <span className="text-sm font-medium text-slate-100">{message || "Running pipeline..."}</span>
        </div>
        <span className="font-mono text-xs tabular-nums text-sky-300">{pct}%</span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <motion.div
          className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400"
          initial={{ width: "5%" }}
          animate={{ width: `${Math.max(5, pct)}%` }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STAGES.map((stage, idx) => {
          const isDone = idx < currentIdx;
          const isActive = idx === currentIdx;
          return (
            <div
              key={stage.id}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                isDone
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : isActive
                  ? "border-sky-400/40 bg-sky-500/10 text-sky-100"
                  : "border-white/5 bg-slate-950/50 text-slate-500"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  isDone
                    ? "bg-emerald-500 text-slate-950"
                    : isActive
                    ? "bg-sky-400 text-slate-950"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {isDone ? <Check className="h-3 w-3 stroke-[3]" /> : idx + 1}
              </span>
              <span className="truncate font-medium">{stage.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
