import { describe, expect, mock, test } from "bun:test";

process.env.MIDTRANS_SERVER_KEY = "sandbox-server-key";
process.env.MIDTRANS_SIGNATURE_SECRET_KEY = "sandbox-signature-secret";

mock.module("server-only", () => ({}));

const { MidtransGatewayError, createSnapTransaction } = await import(
  "@/lib/payments/midtrans/client"
);

describe("createSnapTransaction", () => {
  test("posts to the Snap sandbox endpoint with Basic auth and server amount", async () => {
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;
    const fakeFetch = (async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      capturedUrl = String(input);
      capturedInit = init;

      return Response.json(
        {
          token: "snap-token-1",
          redirect_url:
            "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
        },
        { status: 201 },
      );
    }) as typeof fetch;

    const result = await createSnapTransaction(
      { orderId: "payment-1", grossAmount: 538000 },
      fakeFetch,
    );

    expect(capturedUrl).toBe(
      "https://app.sandbox.midtrans.com/snap/v1/transactions",
    );
    expect(capturedInit?.method).toBe("POST");
    expect(capturedInit?.headers).toEqual({
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from("sandbox-server-key:").toString(
        "base64",
      )}`,
    });
    expect(JSON.parse(String(capturedInit?.body))).toEqual({
      transaction_details: {
        order_id: "payment-1",
        gross_amount: 538000,
      },
    });
    expect(result).toEqual({
      token: "snap-token-1",
      redirectUrl:
        "https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-1",
    });
  });

  test("throws a gateway error for non-success responses", async () => {
    const fakeFetch = (async () =>
      Response.json(
        { error_messages: ["provider error"] },
        { status: 500 },
      )) as unknown as typeof fetch;

    await expect(
      createSnapTransaction(
        { orderId: "payment-1", grossAmount: 538000 },
        fakeFetch,
      ),
    ).rejects.toBeInstanceOf(MidtransGatewayError);
  });

  test("throws a gateway error for invalid JSON or invalid response data", async () => {
    const invalidJsonFetch = (async () =>
      new Response("not json", { status: 201 })) as unknown as typeof fetch;
    const invalidShapeFetch = (async () =>
      Response.json(
        { token: "snap-token-1" },
        { status: 201 },
      )) as unknown as typeof fetch;

    await expect(
      createSnapTransaction(
        { orderId: "payment-1", grossAmount: 538000 },
        invalidJsonFetch,
      ),
    ).rejects.toThrow("Midtrans Snap returned an invalid response.");
    await expect(
      createSnapTransaction(
        { orderId: "payment-1", grossAmount: 538000 },
        invalidShapeFetch,
      ),
    ).rejects.toThrow("Midtrans Snap returned an invalid response.");
  });

  test("throws a gateway error when the network request fails", async () => {
    const failingFetch = (async () => {
      throw new Error("network offline");
    }) as unknown as typeof fetch;

    await expect(
      createSnapTransaction(
        { orderId: "payment-1", grossAmount: 538000 },
        failingFetch,
      ),
    ).rejects.toThrow("Midtrans Snap request failed.");
  });
});
