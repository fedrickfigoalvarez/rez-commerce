import { Star } from "lucide-react";
import { cn } from "cn";

type RatingStarsProps = {
  rating: number;
  className?: string;
};

export function RatingStars({ rating, className }: RatingStarsProps) {
  const roundedRating = Math.round(rating);

  return (
    <span
      role="img"
      aria-label={`Rated ${rating.toFixed(1)} out of 5`}
      className={cn("inline-flex items-center gap-0.5 text-primary", className)}
    >
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          aria-hidden="true"
          className={cn(
            "size-3.5",
            value <= roundedRating ? "fill-current" : "text-muted-foreground/40",
          )}
        />
      ))}
    </span>
  );
}
