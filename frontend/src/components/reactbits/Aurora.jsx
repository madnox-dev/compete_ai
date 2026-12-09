export default function Aurora({ className = "" }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <div className="animate-aurora absolute -top-40 left-1/4 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-sky-500/20 blur-[120px]" />
      <div className="animate-aurora absolute -top-24 right-1/4 h-[28rem] w-[28rem] translate-x-1/3 rounded-full bg-indigo-500/20 blur-[120px]" />
      <div className="animate-aurora absolute top-12 left-1/2 h-[22rem] w-[36rem] -translate-x-1/2 rounded-full bg-emerald-500/10 blur-[110px]" />
    </div>
  );
}
