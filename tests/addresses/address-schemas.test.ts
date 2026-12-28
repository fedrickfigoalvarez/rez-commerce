import { describe, expect, test } from "bun:test";
import {
  createAddressSchema,
  updateAddressSchema,
} from "@/lib/addresses/schemas";

const validAddress = {
  recipientName: "Ayu Lestari",
  phoneNumber: "+62 812-3456-7890",
  addressLine: "Jl. Melati No. 12, RT 03/RW 04",
  city: "Bandung",
  province: "Jawa Barat",
  postalCode: "40115",
};

describe("createAddressSchema", () => {
  test("trims fields and converts an empty notes value to null", () => {
    const parsed = createAddressSchema.parse({
      ...validAddress,
      recipientName: "  Ayu Lestari  ",
      phoneNumber: "  +62 812-3456-7890  ",
      notes: "   ",
      isDefault: true,
      userId: "attacker-user",
    });

    expect(parsed).toEqual({
      ...validAddress,
      notes: null,
      isDefault: true,
    });
  });

  test("accepts an omitted notes field and omitted isDefault", () => {
    const parsed = createAddressSchema.parse(validAddress);

    expect(parsed.notes).toBeUndefined();
    expect(parsed.isDefault).toBeUndefined();
  });

  test("accepts notes and clears them with null", () => {
    expect(
      createAddressSchema.parse({ ...validAddress, notes: "Leave at lobby" })
        .notes,
    ).toBe("Leave at lobby");
    expect(
      createAddressSchema.parse({ ...validAddress, notes: null }).notes,
    ).toBeNull();
  });

  test.each([
    [{ recipientName: "   " }, "recipientName"],
    [{ phoneNumber: "abc" }, "phoneNumber"],
    [{ phoneNumber: "12345" }, "phoneNumber"],
    [{ addressLine: "   " }, "addressLine"],
    [{ city: "" }, "city"],
    [{ province: "" }, "province"],
    [{ postalCode: "12" }, "postalCode"],
    [{ postalCode: "40115!" }, "postalCode"],
    [{ notes: "a".repeat(501) }, "notes"],
    [{ isDefault: "yes" }, "isDefault"],
  ])("rejects invalid input %j", (patch, field) => {
    const result = createAddressSchema.safeParse({
      ...validAddress,
      ...patch,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === field)).toBe(
        true,
      );
    }
  });
});

describe("updateAddressSchema", () => {
  test("accepts a partial update and strips unknown fields", () => {
    const parsed = updateAddressSchema.parse({
      city: "  Jakarta  ",
      notes: null,
      userId: "someone-else",
    });

    expect(parsed).toEqual({ city: "Jakarta", notes: null });
  });

  test("rejects an empty body", () => {
    expect(updateAddressSchema.safeParse({}).success).toBe(false);
  });

  test("rejects a body with only unknown fields", () => {
    expect(
      updateAddressSchema.safeParse({ userId: "someone-else" }).success,
    ).toBe(false);
  });

  test("rejects invalid partial values", () => {
    expect(updateAddressSchema.safeParse({ postalCode: "!" }).success).toBe(
      false,
    );
  });
});
