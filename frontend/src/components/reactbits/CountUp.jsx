import { useEffect, useState } from "react";
import { animate } from "motion/react";

export default function CountUp({
  to = 0,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 0.85,
  className = "",
}) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    const target = Number(to);
    if (!Number.isFinite(target)) {
      setValue(0);
      return undefined;
    }
    const controls = animate(0, target, {
      duration,
      ease: "easeOut",
      onUpdate: (latest) => setValue(latest),
    });
    return () => controls.stop();
  }, [to, duration]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {value.toFixed(decimals)}
      {suffix}
    </span>
  );
}
