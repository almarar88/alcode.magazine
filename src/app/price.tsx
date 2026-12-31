import { useEffect, useState } from 'react';
import NumberFlow from '@number-flow/react';
import { fmtPrice } from './data';

/** Visible catalog price. Kept as plain text so Arabic currency stays fully legible. */
export function Price({ value, className = '' }: { value: number; className?: string }) {
  return <span className={`price-flow ${className}`.trim()}>{fmtPrice(value)}</span>;
}

/** Quantity steppers: NumberFlow is reliable for plain integers. */
export function QtyFlow({ value }: { value: number }) {
  const [live, setLive] = useState(false);
  useEffect(() => { setLive(true); }, []);
  if (!live) return <span className="tabular-nums">{value}</span>;
  return <NumberFlow className="tabular-nums" value={value} locales="ar-AE-u-nu-latn" />;
}
