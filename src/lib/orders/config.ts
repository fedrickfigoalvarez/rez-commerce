import { MAX_ORDER_AMOUNT } from "@/lib/orders/rules";

export type ShippingConfig = {
  flatRate: number;
};

type ShippingEnvironment = Record<string, string | undefined>;

export function getShippingConfig(
  env: ShippingEnvironment = process.env,
): ShippingConfig {
  const raw = env.SIMULATED_SHIPPING_FEE?.trim();

  if (!raw) {
    throw new Error("SIMULATED_SHIPPING_FEE is not set.");
  }

  if (!/^\d+$/.test(raw)) {
    throw new Error(
      "SIMULATED_SHIPPING_FEE must be a non-negative whole-rupiah integer.",
    );
  }

  const flatRate = Number(raw);

  if (!Number.isSafeInteger(flatRate) || flatRate > MAX_ORDER_AMOUNT) {
    throw new Error(
      `SIMULATED_SHIPPING_FEE must be at most ${MAX_ORDER_AMOUNT}.`,
    );
  }

  return { flatRate };
}
