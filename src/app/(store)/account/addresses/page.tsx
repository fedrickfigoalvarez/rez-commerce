import type { Metadata } from "next";
import { AddressManager } from "@/components/account/address-manager";

export const metadata: Metadata = {
  title: "Addresses",
};

export default function AddressesPage() {
  return (
    <section aria-labelledby="addresses-title" className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          Account
        </p>
        <h1
          id="addresses-title"
          className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
        >
          Addresses
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Save shipping addresses and choose which one is used by default.
        </p>
      </header>

      <AddressManager />
    </section>
  );
}
