import { z } from "zod";

const recipientNameSchema = z
  .string()
  .trim()
  .min(1, "Recipient name is required.")
  .max(120, "Recipient name must be 120 characters or fewer.");

const phoneNumberSchema = z
  .string()
  .trim()
  .min(6, "Phone number must be at least 6 characters.")
  .max(30, "Phone number must be 30 characters or fewer.")
  .regex(
    /^[0-9+() -]+$/,
    "Phone number can contain only digits, spaces, +, -, and parentheses.",
  );

const addressLineSchema = z
  .string()
  .trim()
  .min(1, "Address line is required.")
  .max(255, "Address line must be 255 characters or fewer.");

const citySchema = z
  .string()
  .trim()
  .min(1, "City is required.")
  .max(100, "City must be 100 characters or fewer.");

const provinceSchema = z
  .string()
  .trim()
  .min(1, "Province is required.")
  .max(100, "Province must be 100 characters or fewer.");

const postalCodeSchema = z
  .string()
  .trim()
  .min(3, "Postal code must be at least 3 characters.")
  .max(12, "Postal code must be 12 characters or fewer.")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9 -]*[A-Za-z0-9]$/,
    "Postal code must use letters, numbers, spaces, or hyphens.",
  );

const notesSchema = z
  .string()
  .trim()
  .max(500, "Notes must be 500 characters or fewer.")
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .optional();

export const createAddressSchema = z.object({
  recipientName: recipientNameSchema,
  phoneNumber: phoneNumberSchema,
  addressLine: addressLineSchema,
  city: citySchema,
  province: provinceSchema,
  postalCode: postalCodeSchema,
  notes: notesSchema,
  isDefault: z.boolean().optional(),
});

export const updateAddressSchema = z
  .object({
    recipientName: recipientNameSchema.optional(),
    phoneNumber: phoneNumberSchema.optional(),
    addressLine: addressLineSchema.optional(),
    city: citySchema.optional(),
    province: provinceSchema.optional(),
    postalCode: postalCodeSchema.optional(),
    notes: notesSchema,
    isDefault: z.boolean().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, {
    message: "At least one address field must be provided.",
  });

export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
