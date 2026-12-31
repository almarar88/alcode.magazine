/** React Bits Scroll Velocity, used for a cover strip. No skew, no text outline. */
import { useRef, type ReactNode } from 'react';
import { motion, useAnimationFrame, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from 'motion/react';

function wrap(min: number, max: number, v: number) {
  const range = max - min;
  return ((((v - min) % range) + range) % range) + min;
}

export function ScrollVelocity({ children, velocity = 40 }: { children: ReactNode; velocity?: number }) {
  const baseX = useMotionValue(0);
  const copy = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const smooth = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 });
  const factor = useTransform(smooth, [0, 1000], [0, 2], { clamp: false });
  const dir = useRef(1);

  useAnimationFrame((_, delta) => {
    if (reduce) return;
    const width = copy.current?.offsetWidth || 0;
    if (!width) return;
    if (factor.get() < 0) dir.current = -1;
    else if (factor.get() > 0) dir.current = 1;
    let move = dir.current * velocity * (delta / 1000);
    move += dir.current * move * factor.get();
    baseX.set(baseX.get() + move);
  });

  const x = useTransform(baseX, v => {
    const width = copy.current?.offsetWidth || 0;
    return width ? `${wrap(-width, 0, v)}px` : '0px';
  });

  return (
    <div className="velocity-strip" aria-label="رف الأغلفة">
      <motion.div className="velocity-track" style={reduce ? undefined : { x }}>
        <div ref={copy} className="velocity-copy">{children}</div>
        <div className="velocity-copy" aria-hidden="true">{children}</div>
      </motion.div>
    </div>
  );
}
