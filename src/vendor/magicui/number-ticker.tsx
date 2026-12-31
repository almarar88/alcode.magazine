/** Magic UI Number Ticker. Prerender shows the final value; the count starts after mount. MIT, magicuidesign/magicui. */
import { useEffect, useRef, useState, type ComponentPropsWithoutRef } from 'react';
import { useInView, useMotionValue, useSpring } from 'motion/react';
import { reducedMotion } from '../../app/motion';

export function NumberTicker({
  value,
  startValue = 0,
  className = '',
  decimalPlaces = 0,
  ...props
}: ComponentPropsWithoutRef<'span'> & { value: number; startValue?: number; decimalPlaces?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [live, setLive] = useState(false);
  const motionValue = useMotionValue(startValue);
  const springValue = useSpring(motionValue, { damping: 28, stiffness: 220 });
  const inView = useInView(ref, { once: true, margin: '0px' });

  useEffect(() => { setLive(!reducedMotion()); }, []);
  useEffect(() => {
    if (!live || !inView) return;
    motionValue.set(value);
  }, [inView, live, motionValue, value]);
  useEffect(() => springValue.on('change', latest => {
    if (!ref.current) return;
    const settled = Math.abs(latest - value) < 0.51 ? value : latest;
    ref.current.textContent = settled.toLocaleString('en-US', { maximumFractionDigits: decimalPlaces, minimumFractionDigits: decimalPlaces });
  }), [springValue, decimalPlaces, value]);

  const shown = live ? startValue : value;
  const finalText = value.toLocaleString('en-US', { maximumFractionDigits: decimalPlaces, minimumFractionDigits: decimalPlaces });
  return <>
    <span className="sr-only">{finalText}</span>
    <span ref={ref} aria-hidden="true" className={`tabular-nums ${className}`.trim()} {...props}>{shown.toLocaleString('en-US', { maximumFractionDigits: decimalPlaces })}</span>
  </>;
}
