export default function ShinyText({ text, className = "" }) {
  return (
    <span
      className={`animate-shine bg-gradient-to-r from-sky-300 via-white to-emerald-300 bg-clip-text text-transparent ${className}`}
    >
      {text}
    </span>
  );
}
