import { ArrowUpRight, LayoutGrid, Package, Star, Table as TableIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { formatMoney, safeExternalUrl } from "../utils/validators";
import AnimatedList from "./reactbits/AnimatedList";
import SpotlightCard from "./reactbits/SpotlightCard";

function calcDeltaPct(compPrice, targetPrice) {
  if (typeof compPrice !== "number" || typeof targetPrice !== "number" || targetPrice <= 0) {
    return null;
  }
  return ((compPrice - targetPrice) / targetPrice) * 100;
}

function scoreCompetitor(comp, targetProduct) {
  let score = 0;

  const rating = typeof comp.rating === "number" ? comp.rating : 0;
  score += rating * 12;

  const reviews = typeof comp.reviews_count === "number" ? comp.reviews_count : 0;
  score += Math.min(Math.log10(reviews + 1) * 8, 25);

  const stock = String(comp.stock || "").toLowerCase();
  if (stock.includes("out of stock") || stock.includes("unavailable")) {
    score -= 25;
  } else if (stock.includes("in stock")) {
    score += 10;
  }

  const targetPrice = typeof targetProduct?.price === "number" ? targetProduct.price : null;
  const compPrice = typeof comp.price === "number" ? comp.price : null;
  if (targetPrice && targetPrice > 0 && compPrice && compPrice > 0) {
    const ratio = compPrice / targetPrice;
    if (ratio < 0.35) {
      score -= 40;
    } else {
      score += Math.max(0, 20 - Math.abs(1 - ratio) * 20);
      if (compPrice <= targetPrice) score += 8;
    }
  } else if (compPrice === null) {
    score -= 10;
  }

  return score;
}

export default function CompetitorSection({ product, competitors = [], onInspectCompetitor }) {
  const [view, setView] = useState("grid");
  const [sortBy, setSortBy] = useState("default");
  const domain = product?.amazon_domain || "com";

  const sorted = useMemo(() => {
    const copy = [...competitors];
    if (sortBy === "price_asc") {
      copy.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    } else if (sortBy === "price_desc") {
      copy.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
    } else if (sortBy === "rating_desc") {
      copy.sort((a, b) => (b.rating ?? -Infinity) - (a.rating ?? -Infinity));
    } else {
      copy.sort((a, b) => scoreCompetitor(b, product) - scoreCompetitor(a, product));
    }
    return copy;
  }, [competitors, product, sortBy]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">
            Discovered Competitors{" "}
            <span className="ml-1 rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs tabular-nums text-slate-300">
              {competitors.length}
            </span>
          </h3>
          <p className="text-xs text-slate-400">
            Click &ldquo;Set as Target&rdquo; on any competitor to pivot your analysis.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort competitors"
            className="h-9 rounded-xl border border-white/10 bg-slate-900 px-3 text-xs text-slate-200 outline-none focus:border-sky-400/60"
          >
            <option value="default">Sort: Recommended</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating_desc">Rating: Highest First</option>
          </select>

          <div className="inline-flex rounded-xl border border-white/10 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setView("grid")}
              aria-label="Grid view"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs transition ${
                view === "grid" ? "bg-sky-500/20 text-sky-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Cards
            </button>
            <button
              type="button"
              onClick={() => setView("table")}
              aria-label="Table view"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs transition ${
                view === "table" ? "bg-sky-500/20 text-sky-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" /> Table
            </button>
          </div>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
          No competitors were returned for this product yet.
        </div>
      ) : view === "grid" ? (
        <AnimatedList
          items={sorted}
          className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 items-stretch"
          renderItem={(comp) => {
            const delta = calcDeltaPct(comp.price, product?.price);
            const img = Array.isArray(comp.images) ? comp.images[0] : null;
            const link = safeExternalUrl(comp.url);

            return (
              <SpotlightCard className="h-full p-4">
                <div className="flex h-full flex-col justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-white p-2">
                      {img ? (
                        <img
                          src={img}
                          alt={comp.title || comp.asin}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <Package className="h-6 w-6 text-slate-400" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-sky-300">{comp.asin}</span>
                        {delta !== null && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                              delta < 0
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-emerald-500/15 text-emerald-300"
                            }`}
                          >
                            {delta > 0 ? "+" : ""}
                            {delta.toFixed(0)}%
                          </span>
                        )}
                      </div>

                      <h4 className="line-clamp-2 min-h-[2.5rem] text-sm font-medium leading-snug text-slate-100">
                        {comp.title || comp.asin}
                      </h4>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-3">
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-base font-bold tabular-nums text-white">
                        {formatMoney(comp.price, comp.currency || product?.currency, domain)}
                      </span>
                      {comp.rating !== null && comp.rating !== undefined && (
                        <span className="inline-flex items-center gap-1 text-xs tabular-nums text-amber-300">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {Number(comp.rating).toFixed(1)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        data-cursor-target
                        onClick={() => onInspectCompetitor(comp.asin)}
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-sky-400/40 hover:text-sky-200"
                      >
                        Set as Target
                      </button>
                      {link && (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${comp.asin} on Amazon`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-slate-300 transition hover:border-white/25 hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </SpotlightCard>
            );
          }}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/75">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="px-4 py-3 font-medium">ASIN</th>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 text-right font-medium">Price</th>
                <th className="px-4 py-3 text-right font-medium">vs Target</th>
                <th className="px-4 py-3 text-right font-medium">Rating</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sorted.map((comp) => {
                const delta = calcDeltaPct(comp.price, product?.price);
                const link = safeExternalUrl(comp.url);
                return (
                  <tr key={comp.asin} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-4 py-3 font-mono text-sky-300">{comp.asin}</td>
                    <td className="max-w-md px-4 py-3">
                      <div className="line-clamp-1 text-slate-100">{comp.title || comp.asin}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-white">
                      {formatMoney(comp.price, comp.currency || product?.currency, domain)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {delta === null ? (
                        <span className="text-slate-500">—</span>
                      ) : (
                        <span className={delta < 0 ? "text-amber-300" : "text-emerald-300"}>
                          {delta > 0 ? "+" : ""}
                          {delta.toFixed(1)}%
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-300">
                      {comp.rating !== null && comp.rating !== undefined ? `${comp.rating} ★` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onInspectCompetitor(comp.asin)}
                          className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:border-sky-400/40"
                        >
                          Pivot
                        </button>
                        {link && (
                          <a
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sky-300 hover:text-sky-200"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
