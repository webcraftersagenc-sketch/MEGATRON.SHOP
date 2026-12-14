import { Link } from "react-router-dom";
import { useQuery } from "convex/react";
import { Package } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import { useSeo } from "@/lib/seo";
import { date, money, PAYMENT_METHODS, type PaymentMethod } from "@/lib/utils";
import { ButtonLink, EmptyState, Skeleton, StatusBadge, Table } from "@/components/ui";
import { ProductIcon } from "@/components/ProductIcon";

type Orders = FunctionReturnType<typeof api.orders.mine>;

export function OrdersTable({ orders }: { orders: Orders | undefined }) {
  if (orders === undefined) return <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>;
  if (orders.length === 0) return <EmptyState icon={Package} title="No orders yet" text="When you place an order it will show up here." action={<ButtonLink to="/products">Browse products</ButtonLink>} />;
  return (
    <>
      <div className="hidden md:block">
        <Table head={["Order ID", "Date", "Product", "Total", "Payment", "Status", ""]}>
          {orders.map((o) => (
            <tr key={o._id} className="hover:bg-bg/60">
              <td className="px-4 py-3.5 font-mono text-xs font-semibold">{o.orderNumber}</td>
              <td className="px-4 py-3.5 text-muted">{date(o.createdAt)}</td>
              <td className="max-w-[220px] px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <ProductIcon iconKey={o.items[0]?.iconKey ?? "box"} size={30} />
                  <span className="truncate font-medium">{o.items.map((i) => i.productName).join(", ")}</span>
                </div>
              </td>
              <td className="px-4 py-3.5 font-bold">{money(o.total, o.currency)}</td>
              <td className="px-4 py-3.5 text-muted">{PAYMENT_METHODS[o.paymentMethod as PaymentMethod].label}</td>
              <td className="px-4 py-3.5"><StatusBadge status={o.status} /></td>
              <td className="px-4 py-3.5 text-right"><Link to={`/account/orders/${o._id}`} className="text-sm font-semibold text-primary hover:underline">View details</Link></td>
            </tr>
          ))}
        </Table>
      </div>
      <ul className="divide-y divide-line md:hidden">
        {orders.map((o) => (
          <li key={o._id}>
            <Link to={`/account/orders/${o._id}`} className="flex items-center gap-3 p-4">
              <ProductIcon iconKey={o.items[0]?.iconKey ?? "box"} size={42} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{o.items.map((i) => i.productName).join(", ")}</p>
                <p className="text-xs text-muted">{o.orderNumber} · {date(o.createdAt)}</p>
                <div className="mt-1.5"><StatusBadge status={o.status} /></div>
              </div>
              <p className="text-sm font-extrabold">{money(o.total, o.currency)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Orders({ filter: f = "all" }: { filter?: "all" | "pending" | "completed" }) {
  useSeo({ title: "My Orders", noindex: true });
  const orders = useQuery(api.orders.mine, { filter: f });
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{f === "pending" ? "Pending Orders" : f === "completed" ? "Completed Orders" : "My Orders"}</h1>
      <div className="card overflow-hidden">
        <OrdersTable orders={orders} />
      </div>
    </div>
  );
}
