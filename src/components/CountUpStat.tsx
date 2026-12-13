import { useEffect, useRef, useState } from 'react';

interface CountUpStatProps {
  value: string;
  durationMs?: number;
  delayMs?: number;
  className?: string;
}

interface ParsedStat {
  prefix: string;
  target: number;
  decimals: number;
  decimalSep: '.' | ',';
  padLength: number;
  suffix: string;
}

function parseStatValue(raw: string): ParsedStat | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([^0-9]*)(\d+(?:[.,]\d+)?)(.*)$/);
  if (!match) return null;

  const [, prefix, numToken, suffix] = match;
  const decimalSep: '.' | ',' = numToken.includes(',') ? ',' : '.';
  const [intPart, fracPart] = numToken.split(/[.,]/);
  const target = Number(`${intPart}.${fracPart ?? ''}`);
  if (!Number.isFinite(target)) return null;

  const padLength =
    intPart.length > 1 && intPart.startsWith('0') ? intPart.length : 0;

  return {
    prefix,
    target,
    decimals: fracPart ? fracPart.length : 0,
    decimalSep,
    padLength,
    suffix,
  };
}

function formatStatNumber(current: number, parsed: ParsedStat): string {
  const fixed =
    parsed.decimals > 0
      ? current.toFixed(parsed.decimals)
      : Math.round(current).toString();
  const [intPart, fracPart] = fixed.split('.');
  const paddedInt =
    parsed.padLength > 0 ? intPart.padStart(parsed.padLength, '0') : intPart;
  const body =
    fracPart !== undefined ? `${paddedInt}${parsed.decimalSep}${fracPart}` : paddedInt;
  return `${parsed.prefix}${body}${parsed.suffix}`;
}

export function CountUpStat({
  value,
  durationMs = 1400,
  delayMs = 0,
  className = '',
}: CountUpStatProps) {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const [display, setDisplay] = useState(value);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    setDisplay(value);
    hasAnimatedRef.current = false;
  }, [value]);

  useEffect(() => {
    const parsed = parseStatValue(value);
    const el = spanRef.current;
    if (!parsed || !el) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    let timeoutId: number | undefined;

    const startAnimation = () => {
      if (hasAnimatedRef.current) return;
      hasAnimatedRef.current = true;
      setDisplay(formatStatNumber(0, parsed));

      timeoutId = window.setTimeout(() => {
        const startTime = performance.now();
        const tick = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(1, elapsed / durationMs);
          // Smooth cubic ease-out
          const eased = 1 - Math.pow(1 - progress, 3);
          const currentVal = parsed.target * eased;

          if (progress < 1) {
            setDisplay(formatStatNumber(currentVal, parsed));
            rafId = window.requestAnimationFrame(tick);
          } else {
            setDisplay(value);
          }
        };
        rafId = window.requestAnimationFrame(tick);
      }, delayMs);
    };

    if (typeof IntersectionObserver === 'undefined') {
      startAnimation();
      return () => {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
        if (rafId) window.cancelAnimationFrame(rafId);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          startAnimation();
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [value, durationMs, delayMs]);

  return (
    <span ref={spanRef} className={className}>
      {display}
    </span>
  );
}
