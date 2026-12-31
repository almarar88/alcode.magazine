import { useEffect, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { reducedMotion } from './motion';

/** Catalog price: NumberFlow ticks the digits, and «د.إ.» stays plain text so the currency remains fully legible. */
export function Price({ value, className = '' }: { value: number; className?: string }) {
  const [live, setLive] = useState(false);
  useEffect(() => { setLive(!reducedMotion()); }, []);
  const n = Number(value) || 0;
  return <span className={`price-flow ${className}`.trim()}>
    <span className="sr-only">{n.toLocaleString('en-US')} د.إ.</span>
    {live ? <NumberFlow className="tabular-nums" value={n} locales="en-US" format={{ maximumFractionDigits: 2 }} /> : n.toLocaleString('en-US')}
    {' '}د.إ.
  </span>;
}

/** Quantity steppers: NumberFlow is reliable for plain integers. */
export function QtyFlow({ value }: { value: number }) {
  const [live, setLive] = useState(false);
  useEffect(() => { setLive(true); }, []);
  if (!live) return <span className="tabular-nums">{value}</span>;
  return <NumberFlow className="tabular-nums" value={value} locales="ar-AE-u-nu-latn" />;
}
