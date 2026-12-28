import { describe, expect, test } from "bun:test";
import { profileUpdateSchema } from "@/lib/account/schemas";

describe("profileUpdateSchema", () => {
  test("trims the submitted name", () => {
    expect(profileUpdateSchema.parse({ name: "  Ayu Lestari  " })).toEqual({
      name: "Ayu Lestari",
    });
  });

  test.each([
    [{ name: "" }, "Name is required."],
    [{ name: "   " }, "Name is required."],
    [{ name: "a".repeat(101) }, "Name must be 100 characters or fewer."],
  ])("rejects invalid profile input %j", (input, message) => {
    const result = profileUpdateSchema.safeParse(input);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(message);
    }
  });

  test("does not allow role changes through the profile schema", () => {
    expect(
      profileUpdateSchema.parse({ name: "Ayu Lestari", role: "admin" }),
    ).toEqual({ name: "Ayu Lestari" });
  });
});
