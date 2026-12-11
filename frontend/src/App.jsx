import { BarChart3, Clock, FileText, Radar, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchCachedProduct,
  fetchHealth,
  fetchHistory,
  startAnalysis,
  subscribeJobEvents,
} from "./api/client";
import AiPlaybook from "./components/AiPlaybook";
import CommandBar from "./components/CommandBar";
import CompeteLogo from "./components/CompeteLogo";
import CompetitorSection from "./components/CompetitorSection";
import ErrorBoundary from "./components/ErrorBoundary";
import HistoryDrawer from "./components/HistoryDrawer";
import KpiBentoGrid from "./components/KpiBentoGrid";
import MarketCharts from "./components/MarketCharts";
import ScrollWalkthrough from "./components/ScrollWalkthrough";
import Aurora from "./components/reactbits/Aurora";
import ClickSpark from "./components/reactbits/ClickSpark";
import GradientText from "./components/reactbits/GradientText";
import SpotlightCard from "./components/reactbits/SpotlightCard";
import Squares from "./components/reactbits/Squares";
import Stepper from "./components/reactbits/Stepper";
import TargetCursor from "./components/reactbits/TargetCursor";
import TargetProductCard from "./components/TargetProductCard";
import { extractAsinAndDomain } from "./utils/validators";

const START_HIGHLIGHTS = [
  {
    icon: Radar,
    title: "Real-Time Listing Data",
    desc: "Pulls product specs, buybox pricing, stock status, and regional rivals directly from Amazon.",
    color: "rgba(56, 189, 248, 0.14)",
  },
  {
    icon: BarChart3,
    title: "Price & Rating Benchmarks",
    desc: "Maps market spread, median pricing, and rating distribution across competing listings.",
    color: "rgba(16, 185, 129, 0.14)",
  },
  {
    icon: FileText,
    title: "Competitive Positioning",
    desc: "Summarizes price gaps, rating advantages, and concrete next steps anchored to real ASINs.",
    color: "rgba(148, 163, 184, 0.14)",
  },
];

const HERO_CONTAINER_VARIANTS = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.16, ease: "easeIn" },
  },
};

const HERO_ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 12, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function App() {
  const [rawAsin, setRawAsin] = useState("");
  const [domain, setDomain] = useState("in");
  const [geo, setGeo] = useState("");
  const [maxCompetitors, setMaxCompetitors] = useState(5);
  const [forceRefresh, setForceRefresh] = useState(false);

  const [health, setHealth] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [progressState, setProgressState] = useState({
    step: "scraping_product",
    message: "",
    progress: 0,
  });
  const [validationError, setValidationError] = useState("");
  const [apiError, setApiError] = useState("");
  const [bundle, setBundle] = useState(null);

  const unsubscribeRef = useRef(null);
  const progressTimerRef = useRef(null);
  const isStartMode = !bundle && !isLoading && !apiError;

  const refreshHistory = useCallback(async () => {
    try {
      const data = await fetchHistory();
      setHistory(Array.isArray(data?.items) ? data.items : []);
    } catch {
      // backend may still be starting
    }
  }, []);

  useEffect(() => {
    fetchHealth().then(setHealth).catch(() => setHealth(null));
    refreshHistory();
    return () => {
      unsubscribeRef.current?.();
      if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    };
  }, [refreshHistory]);

  const runAnalysis = useCallback(
    async ({ asinInput, selectedDomain, selectedGeo, refresh }) => {
      setValidationError("");
      setApiError("");

      const parsed = extractAsinAndDomain(asinInput);
      if (parsed.error) {
        setValidationError(parsed.error);
        return;
      }

      const effectiveDomain = parsed.domain || selectedDomain;
      if (parsed.domain && parsed.domain !== selectedDomain) {
        setDomain(parsed.domain);
      }

      unsubscribeRef.current?.();
      if (progressTimerRef.current) {
        clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      setIsLoading(true);
      setProgressState({
        step: "scraping_product",
        message: `Fetching target product details for ${parsed.asin}...`,
        progress: 0.08,
      });

      const startedAt = Date.now();
      progressTimerRef.current = setInterval(() => {
        const elapsed = (Date.now() - startedAt) / 1000;
        if (elapsed < 3.5) {
          setProgressState({
            step: "scraping_product",
            message: `Fetching target product details for ${parsed.asin}...`,
            progress: Math.min(0.24, 0.08 + elapsed * 0.045),
          });
        } else if (elapsed < 9) {
          setProgressState({
            step: "searching_competitors",
            message: `Searching Amazon.${effectiveDomain} for competing listings...`,
            progress: Math.min(0.48, 0.26 + (elapsed - 3.5) * 0.04),
          });
        } else if (elapsed < 18) {
          setProgressState({
            step: "scraping_competitors",
            message: "Extracting competitor pricing, ratings & buybox data...",
            progress: Math.min(0.80, 0.50 + (elapsed - 9) * 0.033),
          });
        } else {
          setProgressState({
            step: "analyzing",
            message: "Compiling market benchmarks & positioning summary...",
            progress: Math.min(0.94, 0.82 + (elapsed - 18) * 0.008),
          });
        }
      }, 450);

      const stopProgressTimer = () => {
        if (progressTimerRef.current) {
          clearInterval(progressTimerRef.current);
          progressTimerRef.current = null;
        }
      };

      try {
        const res = await startAnalysis({
          asin: parsed.asin,
          domain: effectiveDomain,
          geo_location: selectedGeo.trim(),
          max_competitors: maxCompetitors,
          force_refresh: refresh,
        });

        stopProgressTimer();

        if (res.status === "cached" && res.result) {
          setBundle(res.result);
          setIsLoading(false);
          refreshHistory();
          return;
        }

        if (res.job_id) {
          unsubscribeRef.current = subscribeJobEvents(res.job_id, {
            onProgress: (ev) => setProgressState(ev),
            onCompleted: (result) => {
              setBundle(result);
              setIsLoading(false);
              refreshHistory();
            },
            onError: (err) => {
              setApiError(err?.message || "Analysis failed.");
              setIsLoading(false);
            },
          });
        } else {
          setIsLoading(false);
        }
      } catch (err) {
        stopProgressTimer();
        setApiError(err?.message || "Failed to start analysis.");
        setIsLoading(false);
      }
    },
    [maxCompetitors, refreshHistory]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    runAnalysis({
      asinInput: rawAsin,
      selectedDomain: domain,
      selectedGeo: geo,
      refresh: forceRefresh,
    });
  };

  const handleSelectSample = (sample) => {
    setRawAsin(sample.asin);
    setDomain(sample.domain);
    setForceRefresh(false);
    runAnalysis({
      asinInput: sample.asin,
      selectedDomain: sample.domain,
      selectedGeo: geo,
      refresh: false,
    });
  };

  const handleLoadCached = async (asin, cachedDomain) => {
    setApiError("");
    setValidationError("");
    setRawAsin(asin);
    const targetDomain = cachedDomain || domain;
    if (cachedDomain) setDomain(cachedDomain);
    try {
      const data = await fetchCachedProduct(asin, cachedDomain);
      setBundle(data);
    } catch (err) {
      if (err?.status === 404) {
        runAnalysis({
          asinInput: asin,
          selectedDomain: targetDomain,
          selectedGeo: geo,
          refresh: false,
        });
        return;
      }
      setApiError(err?.message || "Failed to load cached product.");
    }
  };

  const handleInspectCompetitor = (compAsin) => {
    setRawAsin(compAsin);
    setForceRefresh(false);
    runAnalysis({
      asinInput: compAsin,
      selectedDomain: bundle?.product?.amazon_domain || domain,
      selectedGeo: geo,
      refresh: false,
    });
  };

  const handleResetHome = () => {
    unsubscribeRef.current?.();
    if (progressTimerRef.current) {
      clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    setBundle(null);
    setApiError("");
    setValidationError("");
    setIsLoading(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#070B14] text-slate-100">
      <TargetCursor enabled />
      <ClickSpark />

      <Aurora
        className={`transition-opacity duration-500 ${
          isStartMode ? "h-screen opacity-100" : "h-[420px] opacity-60"
        }`}
      />

      <AnimatePresence>
        {isStartMode && (
          <motion.div
            key="squares-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="pointer-events-none fixed inset-0 z-0"
          >
            <Squares squareSize={48} speed={0.22} />
          </motion.div>
        )}
      </AnimatePresence>

      <header className="sticky top-0 z-30 bg-[#070B14]/35 backdrop-blur-xl supports-[backdrop-filter]:bg-[#070B14]/30">
        <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            data-cursor-target
            onClick={handleResetHome}
            className="flex items-center gap-3 text-left"
          >
            <CompeteLogo size={34} showWordmark />
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-slate-300">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" : "bg-amber-400 animate-pulse"
                }`}
              />
              <span className="font-medium">
                {health ? "Live • 11 Marketplaces" : "Connecting..."}
              </span>
            </span>
          </button>

          <button
            type="button"
            data-cursor-target
            onClick={() => setHistoryOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-slate-200 backdrop-blur-md transition hover:border-sky-400/40 hover:bg-white/[0.08] hover:text-white"
          >
            <Clock className="h-3.5 w-3.5 text-sky-400" />
            <span>History</span>
            <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
              {history.length}
            </span>
          </button>
        </div>
        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-white/[0.12] to-transparent"
        />
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          {isStartMode ? (
            <motion.section
              key="start-view"
              variants={HERO_CONTAINER_VARIANTS}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="mx-auto w-full max-w-6xl"
            >
              <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-5xl flex-col justify-center space-y-8 py-10">
                <motion.div
                  variants={HERO_ITEM_VARIANTS}
                  className="mx-auto max-w-3xl space-y-3 text-center"
                >
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium tracking-wider text-slate-300 backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                    MARKETPLACE INTELLIGENCE
                  </div>

                  <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
                    Amazon <GradientText>Competitor Intelligence</GradientText>
                  </h1>

                  <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">
                    Paste any Amazon ASIN or product URL to benchmark pricing, compare competing
                    listings, and spot positioning gaps.
                  </p>
                </motion.div>

                <motion.div variants={HERO_ITEM_VARIANTS}>
                  <CommandBar
                    rawAsin={rawAsin}
                    onAsinChange={setRawAsin}
                    domain={domain}
                    onDomainChange={setDomain}
                    geo={geo}
                    onGeoChange={setGeo}
                    maxCompetitors={maxCompetitors}
                    onMaxCompetitorsChange={setMaxCompetitors}
                    forceRefresh={forceRefresh}
                    onForceRefreshChange={setForceRefresh}
                    isLoading={isLoading}
                    validationError={validationError}
                    onSubmit={handleSubmit}
                    onSelectSample={handleSelectSample}
                  />
                </motion.div>

                <motion.div
                  variants={HERO_ITEM_VARIANTS}
                  className="grid grid-cols-1 items-stretch gap-4 pt-4 md:grid-cols-3"
                >
                  {START_HIGHLIGHTS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <SpotlightCard
                        key={item.title}
                        spotlightColor={item.color}
                        className="h-full p-5"
                      >
                        <div
                          data-cursor-target
                          className="flex h-full flex-col justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-sky-300">
                              <Icon className="h-4 w-4" />
                            </span>
                            <h2 className="text-sm font-semibold text-white">{item.title}</h2>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-400">{item.desc}</p>
                        </div>
                      </SpotlightCard>
                    );
                  })}
                </motion.div>

                <motion.div
                  variants={HERO_ITEM_VARIANTS}
                  className="pt-2 text-center text-xs text-slate-500"
                >
                  <span className="inline-flex animate-bounce items-center gap-1.5">
                    Scroll to preview how it works ↓
                  </span>
                </motion.div>
              </div>

              <ScrollWalkthrough onTrySample={handleSelectSample} />
            </motion.section>
          ) : (
            <motion.section
              key="dashboard-view"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-8 py-8"
            >
              <div className="space-y-6">
                <div className="max-w-2xl space-y-2">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium tracking-wider text-slate-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                    MARKETPLACE INTELLIGENCE
                  </div>
                  <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    Amazon <GradientText>Competitor Intelligence</GradientText>
                  </h1>
                </div>

                <CommandBar
                  rawAsin={rawAsin}
                  onAsinChange={setRawAsin}
                  domain={domain}
                  onDomainChange={setDomain}
                  geo={geo}
                  onGeoChange={setGeo}
                  maxCompetitors={maxCompetitors}
                  onMaxCompetitorsChange={setMaxCompetitors}
                  forceRefresh={forceRefresh}
                  onForceRefreshChange={setForceRefresh}
                  isLoading={isLoading}
                  validationError={validationError}
                  onSubmit={handleSubmit}
                  onSelectSample={handleSelectSample}
                />
              </div>

              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <Stepper
                    step={progressState.step}
                    message={progressState.message}
                    progress={progressState.progress}
                  />
                </motion.div>
              )}

              {apiError && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-950/40 p-4 text-sm text-rose-200">
                  {apiError}
                </div>
              )}

              {bundle?.product && (
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-8"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>
                      Showing results for{" "}
                      <span className="font-mono font-semibold text-sky-300">
                        {bundle.product.asin}
                      </span>
                      {bundle.cached ? " • Loaded from TinyDB cache" : " • Freshly scraped"}
                    </span>
                    <button
                      type="button"
                      data-cursor-target
                      disabled={isLoading}
                      onClick={() =>
                        runAnalysis({
                          asinInput: bundle.product.asin,
                          selectedDomain: bundle.product.amazon_domain || domain,
                          selectedGeo: bundle.product.geolocation || geo,
                          refresh: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-slate-300 transition hover:border-sky-400/40 hover:text-white disabled:opacity-50"
                    >
                      <RefreshCw className="h-3 w-3" /> Refresh Live
                    </button>
                  </div>

                  <ErrorBoundary>
                    <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                      <div className="lg:col-span-5">
                        <TargetProductCard product={bundle.product} />
                      </div>
                      <div className="lg:col-span-7">
                        <KpiBentoGrid product={bundle.product} metrics={bundle.metrics} />
                      </div>
                    </div>
                  </ErrorBoundary>

                  <ErrorBoundary>
                    <MarketCharts
                      product={bundle.product}
                      competitors={bundle.competitors}
                      metrics={bundle.metrics}
                      analysis={bundle.analysis}
                    />
                  </ErrorBoundary>

                  <ErrorBoundary>
                    <CompetitorSection
                      product={bundle.product}
                      competitors={bundle.competitors}
                      onInspectCompetitor={handleInspectCompetitor}
                    />
                  </ErrorBoundary>

                  <ErrorBoundary>
                    <AiPlaybook bundle={bundle} />
                  </ErrorBoundary>
                </motion.div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      <footer className="relative z-10 mt-12 border-t border-white/[0.06] py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <span>Compete AI — Amazon Pricing &amp; Competitor Benchmarks</span>
          <span className="font-mono text-[11px] text-slate-600">
            11 Regional Marketplaces
          </span>
        </div>
      </footer>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        items={history}
        onSelect={handleLoadCached}
      />
    </div>
  );
}
