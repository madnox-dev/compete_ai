import { motion } from "motion/react";

export default function BlurText({ text, className = "", delay = 0.05 }) {
  const words = String(text || "").split(" ");
  return (
    <span className={`inline-flex flex-wrap gap-x-2 ${className}`}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, filter: "blur(8px)", y: 8 }}
          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          transition={{ duration: 0.45, delay: idx * delay, ease: "easeOut" }}
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
}
