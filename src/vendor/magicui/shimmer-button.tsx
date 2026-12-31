/** Solid hero button. The label stays untouched; the rim carries a quiet glow. MIT origin: magicuidesign/magicui. */
import { forwardRef, type ButtonHTMLAttributes, type CSSProperties } from 'react';

export const ShimmerButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & {
  shimmerColor?: string;
  background?: string;
}>(function ShimmerButton({ background = 'var(--accent)', className = '', children, style, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={`shimmer-btn ${className}`.trim()}
      style={{ '--shimmer-bg': background, ...style } as CSSProperties}
      {...props}
    >
      <span className="shimmer-btn-label">{children}</span>
    </button>
  );
});
