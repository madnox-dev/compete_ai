import { Clock, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { formatMoney } from "../utils/validators";

export default function HistoryDrawer({ open, onClose, items = [], onSelect }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 280 }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-white/10 bg-[#0A101F] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-sky-400" />
                <h2 className="text-sm font-semibold text-white">Cached Analyses ({items.length})</h2>
              </div>
              <button
                type="button"
                data-cursor-target
                onClick={onClose}
                aria-label="Close history"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {items.length === 0 ? (
                <p className="py-12 text-center text-xs text-slate-500">
                  No cached products in TinyDB yet. Run an analysis to populate history.
                </p>
              ) : (
                items.map((item) => (
                  <button
                    key={`${item.asin}-${item.amazon_domain}`}
                    type="button"
                    data-cursor-target
                    onClick={() => {
                      onSelect(item.asin, item.amazon_domain);
                      onClose();
                    }}
                    className="w-full rounded-xl border border-white/10 bg-slate-900/80 p-3.5 text-left transition hover:border-sky-400/40 hover:bg-slate-900"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-sky-300">{item.asin}</span>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
                        amazon.{item.amazon_domain || "com"}
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs font-medium text-slate-200">
                      {item.title || item.asin}
                    </p>
                    <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums text-slate-400">
                      <span>{formatMoney(item.price, item.currency, item.amazon_domain)}</span>
                      <span>{item.rating ? `${item.rating} ★` : ""}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
