/** Magic UI Shimmer Button. The shimmer stays on the rim; label text stays solid. MIT, magicuidesign/magicui. */
import { forwardRef, type ButtonHTMLAttributes, type CSSProperties } from 'react';

export const ShimmerButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & {
  shimmerColor?: string;
  background?: string;
}>(function ShimmerButton({ shimmerColor = '#f3e6cf', background = 'var(--accent)', className = '', children, style, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      className={`shimmer-btn ${className}`.trim()}
      style={{ '--shimmer-color': shimmerColor, '--shimmer-bg': background, ...style } as CSSProperties}
      {...props}
    >
      <span className="shimmer-btn-spark" aria-hidden="true"><span /></span>
      <span className="shimmer-btn-label">{children}</span>
    </button>
  );
});
