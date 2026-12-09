import { useEffect, useRef } from "react";

export default function Squares({
  squareSize = 46,
  speed = 0.25,
  borderColor = "rgba(148, 163, 184, 0.08)",
  hoverColor = "56, 189, 248",
  className = "",
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = null;
    let offset = { x: 0, y: 0 };
    const mouse = { x: -9999, y: -9999, active: false };
    const trails = new Map();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const handleMouseMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        mouse.x = e.clientX - rect.left;
        mouse.y = e.clientY - rect.top;
        mouse.active = true;
      } else {
        mouse.active = false;
      }
    };

    const handleMouseLeave = () => {
      mouse.active = false;
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      ctx.clearRect(0, 0, width, height);

      if (!reducedMotion) {
        offset.x = (offset.x + speed) % squareSize;
        offset.y = (offset.y + speed * 0.6) % squareSize;
      }

      const startX = -squareSize + (offset.x % squareSize);
      const startY = -squareSize + (offset.y % squareSize);

      if (mouse.active) {
        const col = Math.floor((mouse.x - startX) / squareSize);
        const row = Math.floor((mouse.y - startY) / squareSize);
        const key = `${col},${row}`;
        trails.set(key, 1);
      }

      for (let x = startX, col = 0; x < width + squareSize; x += squareSize, col++) {
        for (let y = startY, row = 0; y < height + squareSize; y += squareSize, row++) {
          const key = `${col},${row}`;
          const alpha = trails.get(key) || 0;

          if (alpha > 0.01) {
            ctx.fillStyle = `rgba(${hoverColor}, ${alpha * 0.16})`;
            ctx.fillRect(x, y, squareSize, squareSize);
            ctx.strokeStyle = `rgba(${hoverColor}, ${alpha * 0.45})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, squareSize - 1, squareSize - 1);
            trails.set(key, alpha * 0.92);
          } else {
            if (alpha > 0) trails.delete(key);
            ctx.strokeStyle = borderColor;
            ctx.lineWidth = 1;
            ctx.strokeRect(x + 0.5, y + 0.5, squareSize, squareSize);
          }
        }
      }

      // Soft radial vignette mask so edges fade cleanly into the dark background
      const grad = ctx.createRadialGradient(
        width / 2,
        height * 0.45,
        Math.min(width, height) * 0.15,
        width / 2,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      grad.addColorStop(0, "rgba(7, 11, 20, 0)");
      grad.addColorStop(1, "rgba(7, 11, 20, 0.95)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, [squareSize, speed, borderColor, hoverColor]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
