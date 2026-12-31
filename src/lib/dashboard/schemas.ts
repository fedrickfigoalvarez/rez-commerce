import { z } from "zod";
import { isDateRangeOrdered, isValidDateOnly } from "@/lib/dashboard/rules";

const dateOnlySchema = z
  .string()
  .trim()
  .refine(
    isValidDateOnly,
    "Date must be a valid calendar date in YYYY-MM-DD format.",
  );

export const dashboardQuerySchema = z
  .object({
    from: dateOnlySchema.optional(),
    to: dateOnlySchema.optional(),
  })
  .superRefine((value, context) => {
    if (
      value.from &&
      value.to &&
      !isDateRangeOrdered(value.from, value.to)
    ) {
      context.addIssue({
        code: "custom",
        path: ["to"],
        message: "End date must be on or after start date.",
      });
    }
  });

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
