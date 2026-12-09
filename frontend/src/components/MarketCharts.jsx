import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { formatMoney } from "../utils/validators";
import SpotlightCard from "./reactbits/SpotlightCard";

function CustomTooltip({ active, payload, currency, domain }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="max-w-xs rounded-xl border border-white/15 bg-slate-950/95 p-3 text-xs shadow-xl backdrop-blur-md">
      <div className="flex items-center gap-2">
        <span
          className={`inline-block h-2 w-2 rounded-full ${
            item.isTarget ? "bg-sky-400" : "bg-emerald-400"
          }`}
        />
        <span className="font-mono font-semibold text-slate-200">{item.asin}</span>
        {item.isTarget && (
          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-medium text-sky-300">
            TARGET
          </span>
        )}
      </div>
      <p className="mt-1 line-clamp-2 text-slate-300">{item.title || item.asin}</p>
      <div className="mt-2 flex items-center justify-between gap-4 border-t border-white/10 pt-1.5 font-mono tabular-nums">
        <span className="text-white">{formatMoney(item.price, currency, domain)}</span>
        <span className="text-amber-300">{item.rating} ★</span>
      </div>
    </div>
  );
}

export default function MarketCharts({ product, competitors = [], metrics = {}, analysis = {} }) {
  const domain = product?.amazon_domain || "com";
  const currency = product?.currency;

  const compPoints = competitors
    .filter((c) => typeof c.price === "number" && typeof c.rating === "number")
    .map((c) => ({
      asin: c.asin,
      title: c.title,
      price: c.price,
      rating: c.rating,
      z: 140,
      isTarget: false,
    }));

  const targetPoints =
    typeof product?.price === "number" && typeof product?.rating === "number"
      ? [
          {
            asin: product.asin,
            title: product.title,
            price: product.price,
            rating: product.rating,
            z: 280,
            isTarget: true,
          },
        ]
      : [];

  const hasChartData = compPoints.length > 0 || targetPoints.length > 0;
  const minP = metrics?.min_price;
  const maxP = metrics?.max_price;
  const avgP = metrics?.avg_price;
  const medP = metrics?.median_price;
  const targetP = product?.price;

  const rangeSpan = minP !== null && maxP !== null && maxP > minP ? maxP - minP : null;
  const markerPct =
    rangeSpan && typeof targetP === "number"
      ? Math.max(0, Math.min(100, ((targetP - minP) / rangeSpan) * 100))
      : 50;

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
      <SpotlightCard className="lg:col-span-7 h-[380px] p-5">
        <div className="flex h-full flex-col justify-between">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Price vs. Rating Positioning</h3>
              <p className="text-xs text-slate-400">
                Top-left quadrant = lower price &amp; higher rating sweet spot
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Target
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Competitors
              </span>
            </div>
          </div>

          <div className="mt-3 flex-1 min-h-0">
            {hasChartData ? (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 12, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    type="number"
                    dataKey="price"
                    name="Price"
                    stroke="#94a3b8"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `${v}`}
                  />
                  <YAxis
                    type="number"
                    dataKey="rating"
                    name="Rating"
                    domain={[1, 5]}
                    stroke="#94a3b8"
                    tick={{ fontSize: 11 }}
                  />
                  <ZAxis type="number" dataKey="z" range={[90, 260]} />
                  {avgP ? (
                    <ReferenceLine
                      x={avgP}
                      stroke="rgba(56, 189, 248, 0.35)"
                      strokeDasharray="4 4"
                    />
                  ) : null}
                  {metrics?.avg_rating ? (
                    <ReferenceLine
                      y={metrics.avg_rating}
                      stroke="rgba(16, 185, 129, 0.35)"
                      strokeDasharray="4 4"
                    />
                  ) : null}
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3", stroke: "rgba(255,255,255,0.2)" }}
                    content={<CustomTooltip currency={currency} domain={domain} />}
                  />
                  <Scatter name="Competitors" data={compPoints} fill="#34d399" fillOpacity={0.8} />
                  <Scatter name="Target" data={targetPoints} fill="#38bdf8" />
                </ScatterChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-slate-500">
                Not enough priced &amp; rated listings to plot scatter chart.
              </div>
            )}
          </div>
        </div>
      </SpotlightCard>

      <SpotlightCard className="lg:col-span-5 h-[380px] p-5" spotlightColor="rgba(168, 85, 247, 0.16)">
        <div className="flex h-full flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Market Verdict</h3>
              <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-0.5 text-xs font-semibold text-sky-200">
                {analysis?.positioning_label || "Analyzed"}
              </span>
            </div>
            <p className="mt-3 line-clamp-5 text-sm leading-relaxed text-slate-300">
              {analysis?.positioning || "Run an analysis to evaluate market positioning."}
            </p>
          </div>

          <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-300">Competitor Price Spread</span>
              <span className="font-mono tabular-nums text-slate-400">
                Median: {formatMoney(medP, currency, domain)}
              </span>
            </div>

            <div className="relative h-2.5 w-full rounded-full bg-gradient-to-r from-emerald-500/40 via-sky-500/40 to-rose-500/40">
              {typeof targetP === "number" && (
                <div
                  title={`Target: ${formatMoney(targetP, currency, domain)}`}
                  style={{ left: `calc(${markerPct}% - 7px)` }}
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white bg-sky-400 shadow"
                />
              )}
            </div>

            <div className="grid grid-cols-3 text-xs font-mono tabular-nums">
              <div className="text-left">
                <div className="text-[10px] text-slate-500">MIN</div>
                <div className="text-emerald-300">{formatMoney(minP, currency, domain)}</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-slate-500">AVG</div>
                <div className="text-slate-200">{formatMoney(avgP, currency, domain)}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-500">MAX</div>
                <div className="text-rose-300">{formatMoney(maxP, currency, domain)}</div>
              </div>
            </div>
          </div>
        </div>
      </SpotlightCard>
    </div>
  );
}
