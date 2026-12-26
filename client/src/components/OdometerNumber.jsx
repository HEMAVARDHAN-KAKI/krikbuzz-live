import React, { useEffect, useRef, useState } from 'react';

/**
 * CREX-style odometer rolling digit animation for live scores.
 * Smoothly rolls digits vertically whenever the numeric value changes.
 */
export default function OdometerNumber({ value, className = '', flashOnChange = true }) {
  const str = String(value ?? 0);
  const prevRef = useRef(str);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    if (prevRef.current !== str) {
      prevRef.current = str;
      if (flashOnChange) {
        setPulse(false);
        const raf = requestAnimationFrame(() => setPulse(true));
        const t = setTimeout(() => setPulse(false), 650);
        return () => {
          cancelAnimationFrame(raf);
          clearTimeout(t);
        };
      }
    }
    return undefined;
  }, [str, flashOnChange]);

  return (
    <span className={`odometer tabular ${pulse ? 'odo-flash' : ''} ${className}`}>
      {str.split('').map((ch, idx) => {
        const keyFromRight = `${str.length - idx}`;
        const isDigit = ch >= '0' && ch <= '9';
        if (!isDigit) {
          return (
            <span key={`sym-${idx}-${ch}`} className="odo-char">
              {ch}
            </span>
          );
        }
        return (
          <span key={`pos-${keyFromRight}`} className="odo-slot" aria-hidden="true">
            <span
              className="odo-strip"
              style={{ transform: `translateY(-${Number(ch) * 10}%)` }}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <span key={n} className="odo-digit">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
      <span className="sr-only">{str}</span>
    </span>
  );
}
