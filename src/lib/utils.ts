import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export type Currency = "DZD" | "USD" | "EUR";

export function money(amount: number | null | undefined, currency: Currency | string = "DZD") {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return "—";
  const decimals = currency === "DZD" ? 0 : 2;
  const n = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: 2 }).format(amount);
  if (currency === "USD") return `$${n}`;
  if (currency === "EUR") return `€${n}`;
  return `${n} ${currency}`;
}

export function date(ts: number, withTime = false) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(ts);
}

export function timeAgo(ts: number) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d} d ago` : date(ts);
}

/** Turns Convex errors into readable messages. ConvexError carries the message in `data`. */
export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "data" in e && typeof (e as { data: unknown }).data === "string") return (e as { data: string }).data;
  const msg = e instanceof Error ? e.message : String(e);
  const cleaned = msg
    .replace(/\[CONVEX [^\]]+\]\s*/g, "")
    .replace(/\[Request ID: [^\]]+\]\s*/g, "")
    .replace(/Server Error\s*/g, "")
    .replace(/Uncaught (ConvexError|Error):\s*/g, "")
    .split("\n")[0]
    .replace(/\s+at .*$/, "")
    .trim();
  if (/InvalidSecret|InvalidAccountId|Invalid credentials/i.test(cleaned)) return "Incorrect email or password";
  if (/already exists/i.test(cleaned)) return "An account with this email already exists";
  return cleaned || "Something went wrong. Please try again.";
}

export type OrderStatus =
  | "pending_payment"
  | "payment_review"
  | "paid"
  | "processing"
  | "delivered"
  | "completed"
  | "payment_rejected"
  | "cancelled"
  | "refunded"
  | "delivery_failed";

export const ORDER_STATUS: Record<OrderStatus, { label: string; tone: Tone }> = {
  pending_payment: { label: "Pending Payment", tone: "warning" },
  payment_review: { label: "Payment Review", tone: "info" },
  paid: { label: "Paid", tone: "primary" },
  processing: { label: "Processing", tone: "primary" },
  delivered: { label: "Delivered", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  payment_rejected: { label: "Payment Rejected", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  refunded: { label: "Refunded", tone: "neutral" },
  delivery_failed: { label: "Delivery Failed", tone: "danger" },
};

export const WORKFLOW: OrderStatus[] = ["pending_payment", "payment_review", "paid", "processing", "delivered", "completed"];

export type Tone = "primary" | "success" | "warning" | "danger" | "info" | "neutral";

export const PAYMENT_METHODS = {
  ccp: { label: "CCP", hint: "Algérie Poste — postal account transfer" },
  baridimob: { label: "BaridiMob", hint: "Instant transfer from the BaridiMob app" },
  binance: { label: "Binance Pay", hint: "Crypto payment with Binance Pay (USDT)" },
} as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;

export const DELIVERY_LABEL: Record<string, string> = {
  instant: "Instant Delivery",
  manual: "Manual Delivery",
  gift_link: "Gift Link Delivery",
  license_key: "License Key",
  subscription_invite: "Invitation Delivery",
  account: "Account Delivery",
  custom: "Custom Order",
};

export type TicketStatusKey = "open" | "in_progress" | "waiting_customer" | "resolved" | "closed";
export const TICKET_STATUS: Record<TicketStatusKey, { label: string; tone: Tone }> = {
  open: { label: "Open", tone: "info" },
  in_progress: { label: "In Progress", tone: "primary" },
  waiting_customer: { label: "Waiting for Customer", tone: "warning" },
  resolved: { label: "Resolved", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

export async function uploadFile(uploadUrl: string, file: File): Promise<string> {
  const res = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": file.type }, body: file });
  if (!res.ok) throw new Error("Upload failed");
  const { storageId } = (await res.json()) as { storageId: string };
  return storageId;
}

export function whatsappLink(number: string | undefined, text: string) {
  const n = (number ?? "").replace(/[^\d]/g, "");
  if (!n) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}
