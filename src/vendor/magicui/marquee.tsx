/** Magic UI Marquee, adapted only to the store class names. MIT, magicuidesign/magicui. */
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

export function Marquee({
  className = '',
  reverse = false,
  pauseOnHover = false,
  children,
  repeat = 2,
  ...props
}: ComponentPropsWithoutRef<'div'> & {
  reverse?: boolean;
  pauseOnHover?: boolean;
  children: ReactNode;
  repeat?: number;
}) {
  const count = Math.max(1, Math.floor(repeat));
  return (
    <div {...props} className={`magic-marquee ${pauseOnHover ? 'magic-marquee-pause' : ''} ${className}`.trim()}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`magic-marquee-track ${reverse ? 'is-reverse' : ''}`} aria-hidden={i > 0 || undefined}>
          {children}
        </div>
      ))}
    </div>
  );
}
