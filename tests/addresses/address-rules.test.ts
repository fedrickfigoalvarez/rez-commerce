import { describe, expect, test } from "bun:test";
import {
  canClearDefault,
  resolveNewAddressDefault,
  shouldPromoteDefaultAfterDelete,
} from "@/lib/addresses/rules";

describe("resolveNewAddressDefault", () => {
  test("makes the first address default even when not requested", () => {
    expect(
      resolveNewAddressDefault({
        hasExistingAddress: false,
        requestedDefault: false,
      }),
    ).toBe(true);
  });

  test("keeps later addresses non-default unless requested", () => {
    expect(
      resolveNewAddressDefault({
        hasExistingAddress: true,
        requestedDefault: false,
      }),
    ).toBe(false);
    expect(
      resolveNewAddressDefault({
        hasExistingAddress: true,
        requestedDefault: true,
      }),
    ).toBe(true);
  });
});

describe("shouldPromoteDefaultAfterDelete", () => {
  test("promotes a remaining address only when the deleted address was default", () => {
    expect(
      shouldPromoteDefaultAfterDelete({
        deletedWasDefault: true,
        remainingCount: 1,
      }),
    ).toBe(true);
    expect(
      shouldPromoteDefaultAfterDelete({
        deletedWasDefault: false,
        remainingCount: 1,
      }),
    ).toBe(false);
    expect(
      shouldPromoteDefaultAfterDelete({
        deletedWasDefault: true,
        remainingCount: 0,
      }),
    ).toBe(false);
  });
});

describe("canClearDefault", () => {
  test("rejects explicitly unsetting the current default", () => {
    expect(
      canClearDefault({ existingIsDefault: true, requestedDefault: false }),
    ).toBe(false);
  });

  test("allows unrelated updates and setting another address as default", () => {
    expect(
      canClearDefault({ existingIsDefault: true, requestedDefault: undefined }),
    ).toBe(true);
    expect(
      canClearDefault({ existingIsDefault: true, requestedDefault: true }),
    ).toBe(true);
    expect(
      canClearDefault({ existingIsDefault: false, requestedDefault: false }),
    ).toBe(true);
  });
});
