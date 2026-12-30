import type { OrderReceipt } from "@/lib/orders/receipt";
import { formatDateTime, formatIdr } from "@/lib/format";

export function OrderReceiptDocument({ receipt }: { receipt: OrderReceipt }) {
  const { order, itemCount } = receipt;

  return (
    <article
      aria-labelledby="receipt-title"
      className="mx-auto max-w-3xl rounded-xl border border-border bg-card p-6 text-card-foreground sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0"
    >
      <header className="border-b border-border pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-display text-lg font-semibold uppercase tracking-[0.18em] text-foreground">
              Rez Commerce
            </p>
            <h2
              id="receipt-title"
              className="mt-4 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              Payment receipt
            </h2>
          </div>
          <p className="rounded-sm border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs font-bold tracking-wide text-destructive">
            DEMO - not proof of payment
          </p>
        </div>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Generated from the stored order snapshot for a simulated payment. This
          document is for demo purposes only.
        </p>
      </header>

      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Order reference
          </dt>
          <dd className="mt-1 break-all font-semibold text-foreground">
            {order.id}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Placed
          </dt>
          <dd className="mt-1 text-foreground">
            {formatDateTime(order.createdAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Payment status
          </dt>
          <dd className="mt-1 font-semibold capitalize text-foreground">
            {order.payment.status}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Fulfillment status
          </dt>
          <dd className="mt-1 capitalize text-foreground">{order.status}</dd>
        </div>
      </dl>

      <section
        aria-labelledby="receipt-shipping-title"
        className="mt-8 border-t border-border pt-6"
      >
        <h3
          id="receipt-shipping-title"
          className="text-sm font-semibold uppercase tracking-wider text-foreground"
        >
          Shipping details
        </h3>
        <address className="mt-3 text-sm not-italic leading-relaxed text-foreground">
          <span className="block font-semibold">
            {order.shipping.recipientName}
          </span>
          <span className="block text-muted-foreground">
            {order.shipping.phoneNumber}
          </span>
          <span className="mt-2 block">{order.shipping.addressLine}</span>
          <span className="block">
            {order.shipping.city}, {order.shipping.province}{" "}
            {order.shipping.postalCode}
          </span>
        </address>
        {order.shipping.notes ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Note: {order.shipping.notes}
          </p>
        ) : null}
      </section>

      <section
        aria-labelledby="receipt-items-title"
        className="mt-8 border-t border-border pt-6"
      >
        <h3
          id="receipt-items-title"
          className="text-sm font-semibold uppercase tracking-wider text-foreground"
        >
          Items ({itemCount})
        </h3>
        <div className="mt-3 overflow-x-auto print:overflow-visible">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm print:min-w-0">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Product
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Qty
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Unit price
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-border align-top print:break-inside-avoid"
                >
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-foreground">
                      {item.productName}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.colorName} · Size {item.size}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      SKU {item.sku}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {item.quantity}
                  </td>
                  <td className="py-3 pr-4 text-right tabular-nums text-foreground">
                    {formatIdr(item.unitPrice)}
                  </td>
                  <td className="py-3 text-right font-semibold tabular-nums text-foreground">
                    {formatIdr(item.lineTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="Receipt totals" className="mt-6 ml-auto max-w-sm">
        <dl className="space-y-2.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="font-semibold text-foreground">
              {formatIdr(order.subtotal)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Shipping</dt>
            <dd className="font-semibold text-foreground">
              {formatIdr(order.shippingFee)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-border pt-3 text-base">
            <dt className="font-semibold text-foreground">Total</dt>
            <dd className="font-semibold text-foreground">
              {formatIdr(order.total)}
            </dd>
          </div>
        </dl>
      </section>

      <footer className="mt-8 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        <p className="font-semibold tracking-wide text-foreground">
          DEMO - not proof of payment
        </p>
        <p className="mt-1">
          This receipt was generated for a simulated Midtrans Sandbox payment.
          No real money was charged.
        </p>
      </footer>
    </article>
  );
}
