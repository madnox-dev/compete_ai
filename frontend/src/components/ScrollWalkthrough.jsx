import { ArrowDown, Check, CheckCircle2, Loader2, Play, Sparkles, Star } from "lucide-react";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import SpotlightCard from "./reactbits/SpotlightCard";

const STEPS = [
  {
    num: "01",
    title: "Paste an ASIN or Amazon URL",
    desc: "Drop any 10-character ASIN or full Amazon link across 11 supported marketplaces with optional zip targeting.",
    detail: "Validates ASINs & official amazon.<domain> URLs, then checks the 6-hour TinyDB cache first to save API credits.",
  },
  {
    num: "02",
    title: "Live Scrape & Competitor Discovery",
    desc: "Oxylabs Web API extracts target specs and discovers competing listings in real time over SSE.",
    detail: "Scrapes target metadata, searches multiple sort strategies, and streams live progress percentages to the UI.",
  },
  {
    num: "03",
    title: "Market Quadrant & Ranked Rivals",
    desc: "Plots Price vs. Rating to spot sweet-spot opportunities and ranks competitors from strongest to weakest match.",
    detail: "Computes Min, Median, Avg & Max price benchmarks deterministically and orders rivals by competitive strength.",
  },
  {
    num: "04",
    title: "Grounded Gemini Strategy Playbook",
    desc: "Turns raw marketplace data into a concise verdict badge, 3-line summary, and actionable recommendations.",
    detail: "Verifies every ASIN against scraped listings to prevent hallucinations and unlocks 1-click Markdown/JSON export.",
  },
];

const DEMO_COMPETITORS = [
  { asin: "B0HJ1YVT1V", title: "Samsung Galaxy A36 5G (Dark Blue, 128GB)", price: "₹27,190", delta: "+1%", rating: "4.0" },
  { asin: "B0HLDPFN8T", title: "Samsung A36 5G (Dark Green, 256GB)", price: "₹32,230", delta: "+19%", rating: "3.9" },
  { asin: "B0HJ2G5LD5", title: "Samsung Galaxy A36 5G (Dark Blue, 256GB)", price: "₹33,299", delta: "+23%", rating: "3.9" },
];

function StepCard({ step, index, activeIndex, onActivate, buttonRef }) {
  const isActive = activeIndex === index;

  return (
    <button
      ref={buttonRef}
      type="button"
      data-cursor-target
      onClick={() => onActivate(index)}
      className={`w-full rounded-2xl border p-5 text-left transition-all duration-300 ${
        isActive
          ? "border-sky-400/50 bg-slate-900/90 shadow-lg shadow-sky-500/10 opacity-100 scale-[1.01]"
          : "border-white/10 bg-slate-900/40 opacity-50 hover:opacity-80"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
            isActive
              ? "bg-gradient-to-br from-sky-400 to-emerald-400 text-slate-950"
              : "bg-white/5 text-slate-400"
          }`}
        >
          {step.num}
        </span>
        <h3 className="text-sm font-semibold text-white">{step.title}</h3>
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-slate-400">{step.desc}</p>
      {isActive && step.detail && (
        <motion.p
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          transition={{ duration: 0.25 }}
          className="mt-2.5 border-t border-sky-400/20 pt-2.5 text-[11px] leading-relaxed text-sky-200/90"
        >
          {step.detail}
        </motion.p>
      )}
    </button>
  );
}

function PreviewStage({ activeIndex, onTrySample }) {
  const [typedText, setTypedText] = useState("B0HJ255RGS");

  useEffect(() => {
    if (activeIndex !== 0) return undefined;
    const full = "B0HJ255RGS";
    let idx = 0;
    setTypedText("");
    const timer = setInterval(() => {
      idx += 1;
      setTypedText(full.slice(0, idx));
      if (idx >= full.length) clearInterval(timer);
    }, 85);
    return () => clearInterval(timer);
  }, [activeIndex]);

  return (
    <AnimatePresence mode="wait">
      {activeIndex === 0 && (
        <motion.div
          key="stage-0"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="space-y-5"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-sky-400">
              Input &amp; Validation
            </span>
            <h4 className="text-base font-semibold text-white">Auto-extracts ASIN &amp; Marketplace</h4>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-950/90 p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-10 min-w-0 flex-1 items-center rounded-lg border border-sky-400/40 bg-slate-900 px-3 font-mono text-sm text-white">
                <span>{typedText}</span>
                <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-sky-400" />
              </div>
              <div className="flex h-10 items-center rounded-lg border border-white/10 bg-slate-900 px-3 text-xs text-slate-200">
                [IN] amazon.in
              </div>
              <div className="flex h-10 items-center gap-1.5 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-400 px-4 text-xs font-semibold text-slate-950 shadow shadow-sky-500/20">
                <Sparkles className="h-3.5 w-3.5" /> Analyze
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-[11px] text-slate-400">
            <div className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5">
              <div className="font-mono text-emerald-300">^[A-Z0-9]&#123;10&#125;$</div>
              <div className="mt-0.5">Strict ASIN check</div>
            </div>
            <div className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5">
              <div className="font-mono text-sky-300">11 Domains</div>
              <div className="mt-0.5">com, in, ae, uk, de...</div>
            </div>
            <div className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5">
              <div className="font-mono text-purple-300">TinyDB Cache</div>
              <div className="mt-0.5">Instant repeat loads</div>
            </div>
          </div>
        </motion.div>
      )}

      {activeIndex === 1 && (
        <motion.div
          key="stage-1"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="space-y-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-medium uppercase tracking-wider text-sky-400">
                Real-Time SSE Stream
              </span>
              <h4 className="text-base font-semibold text-white">Scraping Competitor 3/5...</h4>
            </div>
            <span className="font-mono text-xs tabular-nums text-sky-300">68%</span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <motion.div
              initial={{ width: "20%" }}
              animate={{ width: "68%" }}
              transition={{ duration: 0.7, ease: "easeOut" }}
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            {[
              { label: "Target Scrape", done: true },
              { label: "Competitor Search", done: true },
              { label: "Competitor Details", active: true },
              { label: "Gemini Playbook", pending: true },
            ].map((s, idx) => (
              <div
                key={s.label}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 ${
                  s.done
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                    : s.active
                    ? "border-sky-400/40 bg-sky-500/10 text-sky-100"
                    : "border-white/5 bg-slate-950/60 text-slate-500"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                    s.done
                      ? "bg-emerald-500 text-slate-950"
                      : s.active
                      ? "bg-sky-400 text-slate-950"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {s.done ? <Check className="h-3 w-3 stroke-[3]" /> : s.active ? <Loader2 className="h-3 w-3 animate-spin" /> : idx + 1}
                </span>
                <span className="truncate font-medium">{s.label}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {activeIndex === 2 && (
        <motion.div
          key="stage-2"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="space-y-4"
        >
          <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-400/25 bg-sky-500/10 p-3">
            <div className="min-w-0">
              <div className="font-mono text-[11px] text-sky-300">TARGET • B0HJ255RGS</div>
              <div className="truncate text-sm font-semibold text-white">
                Samsung A36 5G (Dark Green, 128 GB)
              </div>
            </div>
            <div className="text-right font-mono tabular-nums shrink-0">
              <div className="text-sm font-bold text-white">₹26,997</div>
              <div className="text-[11px] text-amber-300">3.8 ★</div>
            </div>
          </div>

          <div className="space-y-2">
            {DEMO_COMPETITORS.map((c) => (
              <div
                key={c.asin}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium text-slate-200">{c.title}</div>
                  <div className="font-mono text-[10px] text-slate-500">{c.asin}</div>
                </div>
                <div className="flex items-center gap-2.5 font-mono tabular-nums shrink-0">
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                    {c.delta}
                  </span>
                  <span className="text-white font-semibold">{c.price}</span>
                  <span className="inline-flex items-center gap-0.5 text-amber-300">
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                    {c.rating}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {activeIndex === 3 && (
        <motion.div
          key="stage-3"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
          className="space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-emerald-400">
              Gemini Strategy Playbook
            </span>
            <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
              Value Leader
            </span>
          </div>

          <ul className="space-y-2 text-xs text-slate-200">
            {[
              "Undercuts direct 128GB–256GB Samsung A36 variants by up to 19%.",
              "3.8 ★ rating trails top variant (4.0 ★) by 0.2 stars — highlight value.",
              "Strong in-stock availability creates immediate buybox conversion advantage.",
            ].map((line, i) => (
              <li
                key={i}
                className="flex items-start gap-2 rounded-lg border border-white/5 bg-slate-950/60 px-3 py-2"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span>{line}</span>
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400">Sample preview • Zero API credits used</span>
            <button
              type="button"
              data-cursor-target
              onClick={() => onTrySample({ asin: "B0HJ255RGS", domain: "in" })}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-400 px-4 text-xs font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:brightness-110"
            >
              <Play className="h-3.5 w-3.5 fill-current" /> Run This ASIN Live
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function ScrollWalkthrough({ onTrySample }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const runwayRef = useRef(null);
  const stepRefs = useRef([]);
  const reducedMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: runwayRef,
    offset: ["start 15%", "end 85%"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const nextIdx = Math.min(STEPS.length - 1, Math.max(0, Math.floor(latest * STEPS.length)));
    setActiveIndex(nextIdx);
  });

  const handleStepClick = useCallback((idx) => {
    setActiveIndex(idx);
    if (typeof window === "undefined") return;
    if (window.innerWidth >= 1024 && runwayRef.current) {
      const rect = runwayRef.current.getBoundingClientRect();
      const runwayTop = rect.top + window.scrollY;
      const scrollable = Math.max(0, runwayRef.current.offsetHeight - window.innerHeight * 0.7);
      const targetProgress = (idx + 0.15) / STEPS.length;
      const targetScrollY = runwayTop - window.innerHeight * 0.12 + targetProgress * scrollable;
      window.scrollTo({ top: Math.max(0, targetScrollY), behavior: reducedMotion ? "auto" : "smooth" });
      return;
    }
    stepRefs.current[idx]?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
  }, [reducedMotion]);

  return (
    <section className="border-t border-white/10 py-16 lg:py-24">
      <div className="mb-10 flex flex-col items-center text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-300">
          <ArrowDown className="h-3 w-3 text-sky-400" />
          Interactive Product Walkthrough
        </span>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-3xl">
          See how an ASIN turns into strategy
        </h2>
        <p className="mt-2 max-w-xl text-sm text-slate-400">
          Scroll steadily through the 4 stages below — each step pauses in view so you can explore the live preview.
        </p>
      </div>

      <div ref={runwayRef} className="lg:min-h-[250vh]">
        <div className="grid grid-cols-1 items-center gap-8 lg:sticky lg:top-24 lg:grid-cols-12">
          <div className="relative pl-5 lg:col-span-5">
            <div
              aria-hidden="true"
              className="absolute bottom-2 left-1 top-2 w-0.5 overflow-hidden rounded-full bg-white/10"
            >
              <motion.div
                style={{ scaleY: scrollYProgress }}
                className="h-full w-full origin-top bg-gradient-to-b from-sky-400 via-cyan-300 to-emerald-400"
              />
            </div>

            <div className="space-y-4">
              {STEPS.map((step, idx) => (
                <StepCard
                  key={step.num}
                  step={step}
                  index={idx}
                  activeIndex={activeIndex}
                  onActivate={handleStepClick}
                  buttonRef={(el) => {
                    stepRefs.current[idx] = el;
                  }}
                />
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <SpotlightCard className="p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                    compete-ai / preview
                  </span>
                </div>
                <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[11px] tabular-nums text-sky-300">
                  Step {activeIndex + 1} / {STEPS.length}
                </span>
              </div>

              <div className="min-h-[260px]">
                <PreviewStage activeIndex={activeIndex} onTrySample={onTrySample} />
              </div>
            </SpotlightCard>
          </div>
        </div>
      </div>
    </section>
  );
}
