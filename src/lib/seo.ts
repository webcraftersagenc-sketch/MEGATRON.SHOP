import { useEffect } from "react";

const SITE = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, "") ?? window.location.origin;
const DEFAULT_DESC =
  "Instant premium digital goods: AI subscriptions, 15,000+ master prompt packs, e-commerce e-books and masterclasses. Pay with CCP, BaridiMob or Binance.";

function setMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

/** Dynamic title, description, Open Graph, canonical and optional JSON-LD per page. */
export function useSeo(opts: { title?: string; description?: string; path?: string; jsonLd?: object | null; noindex?: boolean }) {
  const { title, description, path, jsonLd, noindex } = opts;
  const ld = jsonLd ? JSON.stringify(jsonLd) : "";
  useEffect(() => {
    const fullTitle = title ? `${title} | MEGATRON.SHOP` : "MEGATRON.SHOP — Digital Products Marketplace";
    document.title = fullTitle;
    const desc = description ?? DEFAULT_DESC;
    setMeta("name", "description", desc);
    setMeta("property", "og:title", fullTitle);
    setMeta("property", "og:description", desc);
    const url = SITE + (path ?? window.location.pathname);
    setMeta("property", "og:url", url);
    setMeta("name", "robots", noindex ? "noindex,nofollow" : "index,follow");
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = url;

    let script = document.getElementById("ld-json") as HTMLScriptElement | null;
    if (ld) {
      if (!script) {
        script = document.createElement("script");
        script.type = "application/ld+json";
        script.id = "ld-json";
        document.head.appendChild(script);
      }
      script.textContent = ld;
    } else script?.remove();
  }, [title, description, path, ld, noindex]);
}
