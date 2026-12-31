import BezierEasing from 'bezier-easing';

/** One house curve for every motion: a page settling, never a bounce. */
export const easeEnter = BezierEasing(0.16, 1, 0.3, 1);
export const easePress = easeEnter;
export const easeInOut = easeEnter;
export const easeTuple = [0.16, 1, 0.3, 1] as const;

export const cssEase = {
  enter: 'cubic-bezier(0.16, 1, 0.3, 1)',
  press: 'cubic-bezier(0.16, 1, 0.3, 1)',
  inOut: 'cubic-bezier(0.16, 1, 0.3, 1)',
} as const;

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
