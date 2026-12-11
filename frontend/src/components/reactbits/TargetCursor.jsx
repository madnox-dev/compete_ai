import { useEffect, useRef, useState } from "react";

export default function TargetCursor({ enabled = true }) {
  const [visible, setVisible] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [locked, setLocked] = useState(false);

  const boxRef = useRef(null);
  const dotRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion) return undefined;

    document.documentElement.classList.add("custom-cursor-active");
    let rafId = null;
    const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const current = { x: mouse.x, y: mouse.y, w: 28, h: 28 };
    let activeTarget = null;
    let isVisibleLocal = false;

    const updateVisibility = (nextVisible) => {
      if (isVisibleLocal !== nextVisible) {
        isVisibleLocal = nextVisible;
        setVisible(nextVisible);
      }
    };

    const handleMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;

      const el = e.target instanceof Element ? e.target : null;
      const isFormField = Boolean(el?.closest("input, select, textarea"));
      if (isFormField) {
        activeTarget = null;
        setLocked(false);
        updateVisibility(false);
        return;
      }

      updateVisibility(true);
      const target = el?.closest("[data-cursor-target]") || null;
      if (target !== activeTarget) {
        activeTarget = target;
        setLocked(Boolean(target));
      }
    };

    const handleLeave = () => {
      activeTarget = null;
      setLocked(false);
      updateVisibility(false);
    };

    const handleDown = (e) => {
      if (typeof e.clientX === "number" && typeof e.clientY === "number") {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
      }
      setIsPressed(true);
    };

    const handleUp = () => setIsPressed(false);

    window.addEventListener("mousemove", handleMove, { passive: true });
    document.addEventListener("mouseleave", handleLeave);
    window.addEventListener("mousedown", handleDown);
    window.addEventListener("mouseup", handleUp);

    const tick = () => {
      let targetX = mouse.x;
      let targetY = mouse.y;
      let targetW = 22;
      let targetH = 22;

      if (activeTarget && document.contains(activeTarget)) {
        const rect = activeTarget.getBoundingClientRect();
        targetX = rect.left + rect.width / 2;
        targetY = rect.top + rect.height / 2;
        targetW = rect.width + 10;
        targetH = rect.height + 10;
      }

      const ease = activeTarget ? 0.24 : 0.28;
      current.x += (targetX - current.x) * ease;
      current.y += (targetY - current.y) * ease;
      current.w += (targetW - current.w) * ease;
      current.h += (targetH - current.h) * ease;

      if (boxRef.current) {
        boxRef.current.style.transform = `translate3d(${current.x - current.w / 2}px, ${
          current.y - current.h / 2
        }px, 0)`;
        boxRef.current.style.width = `${current.w}px`;
        boxRef.current.style.height = `${current.h}px`;
      }

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mouse.x - 3}px, ${mouse.y - 3}px, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      document.documentElement.classList.remove("custom-cursor-active");
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseleave", handleLeave);
      window.removeEventListener("mousedown", handleDown);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [enabled]);

  if (!enabled) return null;

  const bracketColor = locked ? "border-emerald-400" : "border-sky-400/90";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[9999] transition-opacity duration-150 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Outer wrapper only handles translate3d positioning; inner span handles press scale */}
      <div ref={dotRef} className="fixed left-0 top-0 h-[6px] w-[6px]">
        <span
          className={`block h-full w-full rounded-full transition-all duration-100 ${
            isPressed
              ? "scale-150 bg-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.9)]"
              : locked
              ? "scale-110 bg-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.85)]"
              : "scale-100 bg-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.85)]"
          }`}
        />
      </div>

      {/* Outer wrapper only handles translate3d + size; inner container handles press scale */}
      <div ref={boxRef} className="fixed left-0 top-0">
        <div
          className={`relative h-full w-full transition-transform duration-100 ${
            isPressed ? "scale-95" : "scale-100"
          }`}
        >
          <span
            className={`absolute left-0 top-0 h-2.5 w-2.5 rounded-tl-[3px] border-l-2 border-t-2 transition-colors ${bracketColor}`}
          />
          <span
            className={`absolute right-0 top-0 h-2.5 w-2.5 rounded-tr-[3px] border-r-2 border-t-2 transition-colors ${bracketColor}`}
          />
          <span
            className={`absolute bottom-0 left-0 h-2.5 w-2.5 rounded-bl-[3px] border-b-2 border-l-2 transition-colors ${bracketColor}`}
          />
          <span
            className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-br-[3px] border-b-2 border-r-2 transition-colors ${bracketColor}`}
          />
        </div>
      </div>
    </div>
  );
}
