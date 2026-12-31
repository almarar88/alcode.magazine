/** React Bits Animated Content, limited to a cover wipe. Text opacity stays 1 and blur stays off. */
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { reducedMotion } from '../../app/motion';

export function AnimatedContent({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let stop = () => {};
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([gsapMod, stMod]) => {
      const gsap = gsapMod.gsap;
      const ScrollTrigger = stMod.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)' }, {
          clipPath: 'inset(0 0 0% 0)',
          duration: 0.8,
          ease: 'power3.out',
          clearProps: 'clipPath',
        });
      }, el);
      stop = () => ctx.revert();
    }).catch(() => {});
    return () => stop();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}
