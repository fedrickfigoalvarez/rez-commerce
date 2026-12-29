import "server-only";
import { z } from "zod";
import { getMidtransConfig } from "@/lib/payments/config";

export type CreateSnapTransactionInput = {
  orderId: string;
  grossAmount: number;
};

export type SnapTransaction = {
  token: string;
  redirectUrl: string;
};

export type MidtransSnapGateway = {
  createSnapTransaction(
    input: CreateSnapTransactionInput,
  ): Promise<SnapTransaction>;
};

const SNAP_TRANSACTIONS_URL =
  "https://app.sandbox.midtrans.com/snap/v1/transactions";
const SNAP_REQUEST_TIMEOUT_MS = 10_000;

const snapResponseSchema = z.object({
  token: z.string().min(1),
  redirect_url: z.string().url(),
});

export class MidtransGatewayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MidtransGatewayError";
  }
}

export async function createSnapTransaction(
  input: CreateSnapTransactionInput,
  fetchImpl: typeof fetch = fetch,
): Promise<SnapTransaction> {
  const { serverKey } = getMidtransConfig();
  const authorization = Buffer.from(`${serverKey}:`, "utf8").toString(
    "base64",
  );

  let response: Response;

  try {
    response = await fetchImpl(SNAP_TRANSACTIONS_URL, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${authorization}`,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: input.orderId,
          gross_amount: input.grossAmount,
        },
      }),
      signal: AbortSignal.timeout(SNAP_REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new MidtransGatewayError("Midtrans Snap request failed.");
  }

  if (!response.ok) {
    throw new MidtransGatewayError(
      `Midtrans Snap request failed with status ${response.status}.`,
    );
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new MidtransGatewayError(
      "Midtrans Snap returned an invalid response.",
    );
  }

  const parsed = snapResponseSchema.safeParse(payload);

  if (!parsed.success) {
    throw new MidtransGatewayError(
      "Midtrans Snap returned an invalid response.",
    );
  }

  return {
    token: parsed.data.token,
    redirectUrl: parsed.data.redirect_url,
  };
}

export const midtransSnapGateway: MidtransSnapGateway = {
  createSnapTransaction: (input) => createSnapTransaction(input),
};
