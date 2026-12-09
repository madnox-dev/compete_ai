import { ExternalLink, PackageCheck, Star, Tag } from "lucide-react";
import { useState } from "react";
import { formatMoney, safeExternalUrl } from "../utils/validators";
import SpotlightCard from "./reactbits/SpotlightCard";
import TiltedCard from "./reactbits/TiltedCard";

export default function TargetProductCard({ product }) {
  const [imgFailed, setImgFailed] = useState(false);
  const [showSpecs, setShowSpecs] = useState(false);

  if (!product) return null;

  const imageUrl = !imgFailed && Array.isArray(product.images) ? product.images[0] : null;
  const productUrl = safeExternalUrl(product.url);
  const overview = Array.isArray(product.product_overview) ? product.product_overview.slice(0, 6) : [];

  return (
    <SpotlightCard className="h-full p-5 sm:p-6">
      <div className="flex h-full flex-col justify-between gap-5">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <TiltedCard className="mx-auto sm:mx-0 shrink-0">
            <div className="flex aspect-square w-36 sm:w-40 items-center justify-center rounded-xl bg-white p-3 shadow-inner">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={product.title || product.asin}
                  onError={() => setImgFailed(true)}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-1 text-slate-400">
                  <PackageCheck className="h-8 w-8" />
                  <span className="text-[11px] font-medium">No Image</span>
                </div>
              )}
            </div>
          </TiltedCard>

          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-sky-300">
                <Tag className="h-3 w-3" />
                {product.asin}
              </span>
              {product.brand && (
                <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300">
                  {product.brand}
                </span>
              )}
              {product.stock && (
                <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                  {product.stock}
                </span>
              )}
            </div>

            <h2 className="line-clamp-3 text-base font-semibold leading-snug text-slate-100">
              {product.title || `Amazon Product ${product.asin}`}
            </h2>

            <div className="mt-1 flex flex-wrap items-baseline gap-4">
              <span className="font-mono text-2xl font-bold tabular-nums text-white">
                {formatMoney(product.price, product.currency, product.amazon_domain)}
              </span>
              {product.rating !== null && product.rating !== undefined && (
                <span className="inline-flex items-center gap-1 text-sm font-medium tabular-nums text-amber-300">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {Number(product.rating).toFixed(1)}
                  {product.reviews_count ? (
                    <span className="text-xs text-slate-400">({product.reviews_count})</span>
                  ) : null}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs">
          <div className="min-w-0 flex-1 truncate text-slate-400">
            {Array.isArray(product.category_path) && product.category_path.length > 0
              ? product.category_path.slice(0, 3).join(" › ")
              : `Marketplace: amazon.${product.amazon_domain || "com"}`}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {overview.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSpecs((s) => !s)}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-slate-300 transition hover:border-white/20 hover:text-white"
              >
                {showSpecs ? "Hide specs" : "View specs"}
              </button>
            )}
            {productUrl && (
              <a
                href={productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 font-medium text-sky-300 transition hover:bg-sky-500/20"
              >
                Amazon <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {showSpecs && overview.length > 0 && (
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-slate-950/60 p-3 text-xs sm:grid-cols-2">
            {overview.map((item, idx) => (
              <div key={idx} className="min-w-0 truncate text-slate-300">
                <span className="text-slate-500">{item.title || item.name || "Spec"}: </span>
                <span>{item.description || item.value || JSON.stringify(item)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}
