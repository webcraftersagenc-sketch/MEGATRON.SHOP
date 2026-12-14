import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexReactClient } from "convex/react";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { Toaster } from "sonner";
import App from "./App";
import "./index.css";

const url = import.meta.env.VITE_CONVEX_URL as string | undefined;
const root = createRoot(document.getElementById("root")!);

if (!url) {
  root.render(
    <div style={{ fontFamily: "Inter, sans-serif", padding: 40, maxWidth: 560, margin: "10vh auto", lineHeight: 1.6 }}>
      <h1 style={{ fontSize: 22, fontWeight: 800 }}>MEGATRON.SHOP — backend not configured</h1>
      <p>
        <code>VITE_CONVEX_URL</code> is missing. Run <code>npx convex dev</code> once to create a Convex deployment (it writes <code>.env.local</code>), then restart <code>npm run dev</code>. See README.md.
      </p>
    </div>,
  );
} else {
  const convex = new ConvexReactClient(url);
  root.render(
    <StrictMode>
      <ConvexAuthProvider client={convex}>
        <App />
        <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: "Inter, sans-serif", borderRadius: 14 } }} />
      </ConvexAuthProvider>
    </StrictMode>,
  );
}
