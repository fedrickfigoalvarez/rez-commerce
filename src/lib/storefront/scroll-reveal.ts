export const SCROLL_REVEAL_OFFSET = 16;
export const SCROLL_REVEAL_DURATION = 0.5;
export const SCROLL_REVEAL_EASE: [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

const SCROLL_REVEAL_STAGGER_DELAYS = [0, 0.05, 0.1, 0.15] as const;

export type ScrollRevealMotionOptions = {
  reduceMotion: boolean | null;
  delay?: number;
};

export function getScrollRevealDelay(index: number): number {
  const slot = Math.min(
    Math.max(Math.trunc(index), 0),
    SCROLL_REVEAL_STAGGER_DELAYS.length - 1,
  );

  return SCROLL_REVEAL_STAGGER_DELAYS[slot] ?? 0;
}

export function getScrollRevealAnimation({
  reduceMotion,
  delay = 0,
}: ScrollRevealMotionOptions) {
  const shouldReduceMotion = reduceMotion === true;

  return {
    initial: { opacity: 0, y: SCROLL_REVEAL_OFFSET },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: {
      duration: shouldReduceMotion ? 0 : SCROLL_REVEAL_DURATION,
      delay: shouldReduceMotion ? 0 : delay,
      ease: SCROLL_REVEAL_EASE,
    },
  };
}
