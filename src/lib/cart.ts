import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * The cart stores only ids + quantities (persisted in localStorage for convenience).
 * Prices, availability, coupon discounts and totals are ALWAYS re-read from the server
 * (catalog.cartLines / orders.previewCoupon) and re-computed by the server on order creation.
 */
export type CartLine = { variantId: string; productSlug: string; quantity: number };

type CartState = {
  lines: CartLine[];
  coupon: string;
  add: (line: CartLine, max?: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  setCoupon: (code: string) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      coupon: "",
      add: (line, max = 99) =>
        set((s) => {
          const existing = s.lines.find((l) => l.variantId === line.variantId);
          if (existing)
            return { lines: s.lines.map((l) => (l.variantId === line.variantId ? { ...l, quantity: Math.min(max, l.quantity + line.quantity) } : l)) };
          return { lines: [...s.lines, { ...line, quantity: Math.min(max, line.quantity) }] };
        }),
      setQuantity: (variantId, quantity) =>
        set((s) => ({ lines: s.lines.map((l) => (l.variantId === variantId ? { ...l, quantity: Math.max(1, quantity) } : l)) })),
      remove: (variantId) => set((s) => ({ lines: s.lines.filter((l) => l.variantId !== variantId) })),
      setCoupon: (coupon) => set({ coupon: coupon.trim().toUpperCase() }),
      clear: () => set({ lines: [], coupon: "" }),
    }),
    { name: "megatron-cart-v1" },
  ),
);

export const useCartCount = () => useCart((s) => s.lines.reduce((n, l) => n + l.quantity, 0));
