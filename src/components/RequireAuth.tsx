import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useConvexAuth, useQuery } from "convex/react";
import { ShieldAlert } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { ButtonLink, EmptyState, PageLoader } from "./ui";

/** Client-side gate for UX only. Every Convex function re-checks identity and role on the server. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const loc = useLocation();
  if (isLoading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return <>{children}</>;
}

export function RequireStaff({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const access = useQuery(api.admin.access, isAuthenticated ? {} : "skip");
  const loc = useLocation();
  if (isLoading || (isAuthenticated && access === undefined)) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  if (access?.role !== "admin" && access?.role !== "staff")
    return (
      <div className="grid min-h-dvh place-items-center bg-bg p-6">
        <div className="card w-full max-w-md">
          <EmptyState icon={ShieldAlert} title="Access denied" text="This area is restricted to store staff." action={<ButtonLink to="/">Back to store</ButtonLink>} />
        </div>
      </div>
    );
  return <>{children}</>;
}
