import type { ReactNode } from "react";
import { cn } from "cn";
import { ScrollReveal } from "@/components/storefront/scroll-reveal";

type StoreSectionProps = {
  id?: string;
  ariaLabelledBy?: string;
  className?: string;
  children: ReactNode;
};

export function StoreSection({
  id,
  ariaLabelledBy,
  className,
  children,
}: StoreSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={ariaLabelledBy}
      className={cn("py-14 sm:py-16 lg:py-20", className)}
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {children}
      </div>
    </section>
  );
}

type StoreSectionHeadingProps = {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
};

export function StoreSectionHeading({
  id,
  eyebrow,
  title,
  description,
  action,
}: StoreSectionHeadingProps) {
  return (
    <ScrollReveal className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          {eyebrow}
        </p>
        <h2
          id={id}
          className="font-display text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl"
        >
          {title}
        </h2>
        {description ? (
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </ScrollReveal>
  );
}
