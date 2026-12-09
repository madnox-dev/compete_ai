import { motion } from "motion/react";

export default function AnimatedList({ items = [], renderItem, className = "" }) {
  return (
    <div className={className}>
      {items.map((item, idx) => (
        <motion.div
          key={item?.asin || item?.id || idx}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, delay: Math.min(idx * 0.05, 0.35), ease: "easeOut" }}
        >
          {renderItem(item, idx)}
        </motion.div>
      ))}
    </div>
  );
}
