import BezierEasing from 'bezier-easing';

/** Tuned curves for the house: enter like a page turning, press like a stamp. */
export const easeEnter = BezierEasing(0.16, 1, 0.3, 1);
export const easePress = BezierEasing(0.2, 0.8, 0.2, 1);
export const easeInOut = BezierEasing(0.65, 0, 0.35, 1);

export const cssEase = {
  enter: 'cubic-bezier(0.16, 1, 0.3, 1)',
  press: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  inOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
} as const;

export const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
