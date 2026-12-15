import { useEffect, useRef, useState } from 'react';

export default function AnimatedNumber({ value = 0, duration = 320 }) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === target) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      currentRef.current = target;
      const id = window.requestAnimationFrame(() => setDisplay(target));
      return () => window.cancelAnimationFrame(id);
    }

    let rafId = null;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased = 1 - (1 - progress) ** 3;
      const nextVal = Math.round(startVal + (target - startVal) * eased);
      currentRef.current = nextVal;
      setDisplay(nextVal);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    }

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [target, duration]);

  return <span className="tabular-nums">{display}</span>;
}
