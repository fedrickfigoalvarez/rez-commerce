"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "cn";
import { getScrollRevealAnimation } from "@/lib/storefront/scroll-reveal";

type ScrollRevealProps = {
  as?: "div" | "section" | "article" | "li";
  children: ReactNode;
  className?: string;
  delay?: number;
};

export function ScrollReveal({
  as = "div",
  children,
  className,
  delay,
}: ScrollRevealProps) {
  const shouldReduceMotion = useReducedMotion();
  const animation = getScrollRevealAnimation({
    reduceMotion: shouldReduceMotion,
    delay,
  });
  const props = {
    ...animation,
    "data-scroll-reveal": "",
    className: cn(className),
  };

  if (as === "li") {
    return <motion.li {...props}>{children}</motion.li>;
  }

  if (as === "section") {
    return <motion.section {...props}>{children}</motion.section>;
  }

  if (as === "article") {
    return <motion.article {...props}>{children}</motion.article>;
  }

  return <motion.div {...props}>{children}</motion.div>;
}
