export const CART_UPDATED_EVENT = "rez:cart-updated";
export const MAX_DISPLAYED_CART_COUNT = 99;

export function getCartCountDisplay(count: number): string {
  if (count > MAX_DISPLAYED_CART_COUNT) {
    return `${MAX_DISPLAYED_CART_COUNT}+`;
  }

  return String(Math.max(count, 0));
}

export function getCartCountLabel(count: number): string {
  if (count <= 0) {
    return "Shopping cart";
  }

  return `Shopping cart, ${count} ${count === 1 ? "item" : "items"}`;
}

export function notifyCartUpdated(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new Event(CART_UPDATED_EVENT));
}

export function subscribeToCartUpdates(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(CART_UPDATED_EVENT, listener);

  return () => {
    window.removeEventListener(CART_UPDATED_EVENT, listener);
  };
}
