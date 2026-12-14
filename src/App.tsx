import { Component, lazy, Suspense, useEffect, type ReactNode } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AlertOctagon } from "lucide-react";
import { StoreLayout } from "@/components/layout/StoreLayout";
import { RequireAuth, RequireStaff } from "@/components/RequireAuth";
import { Button, PageLoader } from "@/components/ui";
import Home from "@/pages/Home";
import Products from "@/pages/Products";
import ProductDetail from "@/pages/ProductDetail";
import Cart from "@/pages/Cart";
import { About, NotFound, Support, Terms } from "@/pages/Info";
import { ForgotPassword, Login, Register } from "@/pages/Auth";

const Checkout = lazy(() => import("@/pages/Checkout"));
const AccountLayout = lazy(() => import("@/pages/account/AccountLayout"));
const AccountOverview = lazy(() => import("@/pages/account/Overview"));
const AccountOrders = lazy(() => import("@/pages/account/Orders"));
const AccountOrderDetail = lazy(() => import("@/pages/account/OrderDetail"));
const AccountProfile = lazy(() => import("@/pages/account/Profile"));
const accountSupport = () => import("@/pages/account/Support");
const Tickets = lazy(() => accountSupport().then((m) => ({ default: m.Tickets })));
const NewTicket = lazy(() => accountSupport().then((m) => ({ default: m.NewTicket })));
const TicketDetail = lazy(() => accountSupport().then((m) => ({ default: m.TicketDetail })));

const AdminLayout = lazy(() => import("@/pages/admin/AdminLayout"));
const AdminOverview = lazy(() => import("@/pages/admin/Overview"));
const ord = () => import("@/pages/admin/Orders");
const AdminOrders = lazy(ord);
const AdminOrderDetail = lazy(() => ord().then((m) => ({ default: m.AdminOrderDetail })));
const AdminPayments = lazy(() => ord().then((m) => ({ default: m.AdminPayments })));
const cat = () => import("@/pages/admin/Catalog");
const AdminProducts = lazy(() => cat().then((m) => ({ default: m.AdminProducts })));
const AdminProductEdit = lazy(() => cat().then((m) => ({ default: m.AdminProductEdit })));
const AdminCategories = lazy(() => cat().then((m) => ({ default: m.AdminCategories })));
const ops = () => import("@/pages/admin/Operations");
const AdminSuppliers = lazy(() => ops().then((m) => ({ default: m.AdminSuppliers })));
const AdminSupplierDetail = lazy(() => ops().then((m) => ({ default: m.AdminSupplierDetail })));
const AdminInventory = lazy(() => ops().then((m) => ({ default: m.AdminInventory })));
const AdminCustomers = lazy(() => ops().then((m) => ({ default: m.AdminCustomers })));
const fin = () => import("@/pages/admin/Finance");
const AdminTransactions = lazy(() => fin().then((m) => ({ default: m.AdminTransactions })));
const AdminReports = lazy(() => fin().then((m) => ({ default: m.AdminReports })));
const AdminCoupons = lazy(() => fin().then((m) => ({ default: m.AdminCoupons })));
const set = () => import("@/pages/admin/Settings");
const AdminSettings = lazy(() => set().then((m) => ({ default: m.AdminSettings })));
const AdminStaff = lazy(() => set().then((m) => ({ default: m.AdminStaff })));
const AdminTickets = lazy(() => set().then((m) => ({ default: m.AdminTickets })));
const AdminTicketDetail = lazy(() => set().then((m) => ({ default: m.AdminTicketDetail })));

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-[60vh] place-items-center p-6">
        <div className="card max-w-md p-8 text-center">
          <AlertOctagon className="mx-auto size-10 text-danger" />
          <h1 className="mt-4 text-lg font-bold">Something went wrong</h1>
          <p className="mt-1 text-sm text-muted">An unexpected error occurred while showing this page.</p>
          <Button className="mt-5" onClick={() => window.location.reload()}>Reload page</Button>
        </div>
      </div>
    );
  }
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

const S = ({ children }: { children: ReactNode }) => <Suspense fallback={<PageLoader />}>{children}</Suspense>;

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ErrorBoundary>
        <S>
          <Routes>
            <Route element={<StoreLayout />}>
              <Route index element={<Home />} />
              <Route path="products" element={<Products />} />
              <Route path="products/:slug" element={<ProductDetail />} />
              <Route path="categories/:slug" element={<Products />} />
              <Route path="cart" element={<Cart />} />
              <Route path="checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
              <Route path="about" element={<About />} />
              <Route path="support" element={<Support />} />
              <Route path="terms" element={<Terms />} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="forgot-password" element={<ForgotPassword />} />
              <Route path="account" element={<RequireAuth><AccountLayout /></RequireAuth>}>
                <Route index element={<AccountOverview />} />
                <Route path="orders" element={<AccountOrders />} />
                <Route path="orders/pending" element={<AccountOrders filter="pending" />} />
                <Route path="orders/completed" element={<AccountOrders filter="completed" />} />
                <Route path="orders/:orderId" element={<AccountOrderDetail />} />
                <Route path="profile" element={<AccountProfile />} />
                <Route path="support" element={<Tickets />} />
                <Route path="support/new" element={<NewTicket />} />
                <Route path="support/:ticketId" element={<TicketDetail />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="admin" element={<RequireStaff><AdminLayout /></RequireStaff>}>
              <Route index element={<AdminOverview />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="orders/:orderId" element={<AdminOrderDetail />} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="products" element={<AdminProducts />} />
              <Route path="products/:productId" element={<AdminProductEdit />} />
              <Route path="categories" element={<AdminCategories />} />
              <Route path="suppliers" element={<AdminSuppliers />} />
              <Route path="suppliers/:supplierId" element={<AdminSupplierDetail />} />
              <Route path="inventory" element={<AdminInventory />} />
              <Route path="customers" element={<AdminCustomers />} />
              <Route path="transactions" element={<AdminTransactions />} />
              <Route path="reports" element={<AdminReports />} />
              <Route path="coupons" element={<AdminCoupons />} />
              <Route path="tickets" element={<AdminTickets />} />
              <Route path="tickets/:ticketId" element={<AdminTicketDetail />} />
              <Route path="settings" element={<AdminSettings />} />
              <Route path="staff" element={<AdminStaff />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </S>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
