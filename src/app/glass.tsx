import { useEffect, useState, type ComponentType, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { reducedMotion } from './motion';

type LiquidGlassProps = {
  children: ReactNode;
  className?: string;
  displacementScale?: number;
  blurAmount?: number;
  saturation?: number;
  aberrationIntensity?: number;
  elasticity?: number;
  cornerRadius?: number;
  padding?: string;
  style?: CSSProperties;
  overLight?: boolean;
  mode?: 'standard' | 'polar' | 'prominent' | 'shader';
};

/**
 * Sticky header and phone nav stay on this sandy frost.
 * liquid-glass-react centres itself with top/left 50% and a -50% shift, sizes as
 * inline-flex, and paints children in white 20px system type. Those defaults pull
 * a full-width bar out of place and recolour Arabic, so the bars keep the same
 * blur, saturation, and rim in CSS.
 */
export function SandyGlass({ as: Tag = 'div', className = '', children, ...rest }: { as?: 'div' | 'header' | 'nav' | 'section'; className?: string; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  return <Tag className={`sandy-glass ${className}`.trim()} {...rest}>{children}</Tag>;
}

/** Club card: liquid-glass-react after mount, sandy frost during prerender. */
export function ClubGlass({ className = '', children }: { className?: string; children: ReactNode }) {
  const [Glass, setGlass] = useState<ComponentType<LiquidGlassProps> | null>(null);
  useEffect(() => {
    if (reducedMotion() || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
    import('liquid-glass-react').then(mod => setGlass(() => mod.default)).catch(() => {});
  }, []);
  const card = <section className={`tier-card sandy-glass ${className}`.trim()} data-testid="tier-card">{children}</section>;
  if (!Glass) return card;
  return <div className="club-liquid" data-glass="liquid">
    <Glass
      className="club-liquid-pane"
      overLight
      elasticity={0}
      cornerRadius={20}
      padding="0px"
      blurAmount={0.08}
      saturation={130}
      aberrationIntensity={0.35}
      displacementScale={16}
      style={{ position: 'relative', top: '0px', left: '0px', width: '100%' }}
    >
      {card}
    </Glass>
  </div>;
}
