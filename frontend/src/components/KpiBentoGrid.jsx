import { DollarSign, Layers, Star, TrendingDown, TrendingUp } from "lucide-react";
import { getCurrencyPrefix } from "../utils/validators";
import CountUp from "./reactbits/CountUp";
import SpotlightCard from "./reactbits/SpotlightCard";

export default function KpiBentoGrid({ product, metrics = {} }) {
  const domain = product?.amazon_domain || "com";
  const prefix = getCurrencyPrefix(product?.currency, domain);
  const targetPrice = product?.price;
  const avgPrice = metrics?.avg_price;
  const deltaPct = metrics?.price_delta_pct;
  const ratingDelta = metrics?.rating_delta;

  const isHigherPrice = typeof deltaPct === "number" && deltaPct > 0;
  const isHigherRating = typeof ratingDelta === "number" && ratingDelta >= 0;

  return (
    <div className="grid h-full grid-cols-1 gap-4 sm:grid-cols-2">
      <SpotlightCard className="h-full p-5" spotlightColor="rgba(56, 189, 248, 0.18)">
        <div className="flex h-full flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Target Price
            </span>
            <DollarSign className="h-4 w-4 text-sky-400" />
          </div>
          <div className="font-mono text-2xl font-bold text-white">
            {targetPrice !== null && targetPrice !== undefined ? (
              <CountUp to={targetPrice} decimals={2} prefix={prefix} />
            ) : (
              "N/A"
            )}
          </div>
          <p className="text-xs text-slate-400">
            Marketplace: <span className="text-slate-200">amazon.{domain}</span>
          </p>
        </div>
      </SpotlightCard>

      <SpotlightCard className="h-full p-5" spotlightColor="rgba(16, 185, 129, 0.18)">
        <div className="flex h-full flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Market Avg Price
            </span>
            <Layers className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="font-mono text-2xl font-bold text-white">
            {avgPrice !== null && avgPrice !== undefined ? (
              <CountUp to={avgPrice} decimals={2} prefix={prefix} />
            ) : (
              "N/A"
            )}
          </div>
          <p className="text-xs tabular-nums text-slate-400">
            Across <span className="text-slate-200">{metrics?.competitor_count ?? 0}</span> competitors
          </p>
        </div>
      </SpotlightCard>

      <SpotlightCard
        className="h-full p-5"
        spotlightColor={isHigherPrice ? "rgba(244, 63, 94, 0.18)" : "rgba(16, 185, 129, 0.18)"}
      >
        <div className="flex h-full flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Price Gap vs Avg
            </span>
            {isHigherPrice ? (
              <TrendingUp className="h-4 w-4 text-rose-400" />
            ) : (
              <TrendingDown className="h-4 w-4 text-emerald-400" />
            )}
          </div>
          <div
            className={`font-mono text-2xl font-bold ${
              deltaPct === null || deltaPct === undefined
                ? "text-slate-300"
                : isHigherPrice
                ? "text-rose-300"
                : "text-emerald-300"
            }`}
          >
            {deltaPct !== null && deltaPct !== undefined ? (
              <CountUp
                to={Math.abs(deltaPct)}
                decimals={1}
                prefix={deltaPct > 0 ? "+" : deltaPct < 0 ? "-" : ""}
                suffix="%"
              />
            ) : (
              "N/A"
            )}
          </div>
          <p className="text-xs text-slate-400">
            {deltaPct === null || deltaPct === undefined
              ? "Need priced listings"
              : isHigherPrice
              ? "Priced above competitor average"
              : "Priced below competitor average"}
          </p>
        </div>
      </SpotlightCard>

      <SpotlightCard className="h-full p-5" spotlightColor="rgba(251, 191, 36, 0.18)">
        <div className="flex h-full flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Rating Edge
            </span>
            <Star className="h-4 w-4 text-amber-400" />
          </div>
          <div
            className={`font-mono text-2xl font-bold ${
              ratingDelta === null || ratingDelta === undefined
                ? "text-slate-300"
                : isHigherRating
                ? "text-amber-300"
                : "text-rose-300"
            }`}
          >
            {ratingDelta !== null && ratingDelta !== undefined ? (
              <CountUp
                to={Math.abs(ratingDelta)}
                decimals={2}
                prefix={ratingDelta > 0 ? "+" : ratingDelta < 0 ? "-" : ""}
                suffix=" ★"
              />
            ) : (
              "N/A"
            )}
          </div>
          <p className="text-xs tabular-nums text-slate-400">
            Avg competitor rating:{" "}
            <span className="text-slate-200">
              {metrics?.avg_rating !== null && metrics?.avg_rating !== undefined
                ? `${metrics.avg_rating} ★`
                : "N/A"}
            </span>
          </p>
        </div>
      </SpotlightCard>
    </div>
  );
}
