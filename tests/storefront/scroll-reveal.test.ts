import { describe, expect, test } from "bun:test";
import {
  SCROLL_REVEAL_DURATION,
  SCROLL_REVEAL_OFFSET,
  getScrollRevealAnimation,
  getScrollRevealDelay,
} from "@/lib/storefront/scroll-reveal";

describe("getScrollRevealAnimation", () => {
  test("fades up once when the element enters the viewport", () => {
    const animation = getScrollRevealAnimation({
      reduceMotion: false,
      delay: 0.1,
    });

    expect(animation.initial).toEqual({
      opacity: 0,
      y: SCROLL_REVEAL_OFFSET,
    });
    expect(animation.whileInView).toEqual({ opacity: 1, y: 0 });
    expect(animation.viewport).toEqual({ once: true, amount: 0.15 });
    expect(animation.transition).toEqual({
      duration: SCROLL_REVEAL_DURATION,
      delay: 0.1,
      ease: [0.22, 1, 0.36, 1],
    });
  });

  test("uses zero duration and no delay when reduced motion is preferred", () => {
    const animation = getScrollRevealAnimation({
      reduceMotion: true,
      delay: 0.15,
    });

    expect(animation.transition.duration).toBe(0);
    expect(animation.transition.delay).toBe(0);
    expect(animation.viewport.once).toBe(true);
  });
});

describe("getScrollRevealDelay", () => {
  test("stagger starts at zero and caps after four items", () => {
    expect(getScrollRevealDelay(-1)).toBe(0);
    expect(getScrollRevealDelay(0)).toBe(0);
    expect(getScrollRevealDelay(1)).toBe(0.05);
    expect(getScrollRevealDelay(2)).toBe(0.1);
    expect(getScrollRevealDelay(3)).toBe(0.15);
    expect(getScrollRevealDelay(10)).toBe(0.15);
  });
});
