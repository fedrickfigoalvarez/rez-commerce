export type CartQuantityResult =
  | { ok: true; nextQuantity: number }
  | { ok: false; available: number; currentQuantity: number };

export function resolveCartQuantity({
  currentQuantity,
  requestedQuantity,
  stockQuantity,
}: {
  currentQuantity: number;
  requestedQuantity: number;
  stockQuantity: number;
}): CartQuantityResult {
  const nextQuantity = currentQuantity + requestedQuantity;

  if (
    !Number.isSafeInteger(nextQuantity) ||
    stockQuantity < 0 ||
    nextQuantity > stockQuantity
  ) {
    return {
      ok: false,
      available: Math.max(stockQuantity, 0),
      currentQuantity,
    };
  }

  return { ok: true, nextQuantity };
}
