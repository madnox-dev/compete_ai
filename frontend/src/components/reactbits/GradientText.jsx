export default function GradientText({ children, className = "" }) {
  return (
    <span
      className={`animate-gradient-flow bg-gradient-to-r from-sky-400 via-cyan-200 to-emerald-400 bg-[length:200%_auto] bg-clip-text text-transparent ${className}`}
    >
      {children}
    </span>
  );
}
