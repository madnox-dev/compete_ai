export default function StarBorder({ children, className = "", innerClassName = "" }) {
  return (
    <div className={`relative rounded-2xl p-[1px] ${className}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
      >
        <div className="animate-star-glow absolute -inset-x-12 -top-12 h-32 rounded-full bg-gradient-to-r from-sky-500/50 via-cyan-300/60 to-emerald-400/50 blur-xl" />
      </div>
      <div
        className={`relative z-10 rounded-[15px] border border-white/10 bg-slate-950/90 backdrop-blur-xl ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
