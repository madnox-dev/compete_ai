import { useId } from "react";

export default function CompeteLogo({
  size = 34,
  showWordmark = true,
  showTagline = false,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
  const cGradId = `c-grad-${uid}`;
  const barGradId = `bar-grad-${uid}`;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_0_10px_rgba(34,211,238,0.28)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={cGradId} x1="8" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="50%" stopColor="#22D3EE" />
            <stop offset="100%" stopColor="#4ADE80" />
          </linearGradient>
          <linearGradient id={barGradId} x1="28" y1="22" x2="46" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#4ADE80" />
          </linearGradient>
        </defs>

        <path
          d="M47 21.5C43.6 16.9 38.2 14 32 14C21.5 14 13 22.5 13 33C13 43.5 21.5 52 32 52C38.4 52 44 48.9 47.4 44.1L40.6 39.4C38.7 42.2 35.6 44 32 44C25.9 44 21 39.1 21 33C21 26.9 25.9 22 32 22C35.4 22 38.5 23.6 40.4 26.2L47 21.5Z"
          fill={`url(#${cGradId})`}
        />
        <rect x="28.5" y="32" width="4" height="7.5" rx="1.2" fill={`url(#${barGradId})`} />
        <rect x="34.5" y="28" width="4" height="11.5" rx="1.2" fill={`url(#${barGradId})`} />
        <rect x="40.5" y="23.5" width="4" height="16" rx="1.2" fill={`url(#${barGradId})`} />
        <path
          d="M8.5 39.5C7.2 44.8 14.5 47.2 26 43.8C36 40.9 44.5 35.2 50 30.2C43 37.8 33.2 45.2 21.5 47.8C12.2 49.8 5.5 46.2 8.5 39.5Z"
          fill={`url(#${cGradId})`}
        />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-tight text-white">
            Compete{" "}
            <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
              AI
            </span>
          </span>
          {showTagline && (
            <span className="mt-1 text-[9px] font-medium tracking-[0.22em] text-slate-400">
              ANALYZE <span className="text-emerald-400">•</span> COMPARE{" "}
              <span className="text-emerald-400">•</span> OUTPERFORM
            </span>
          )}
        </div>
      )}
    </div>
  );
}
