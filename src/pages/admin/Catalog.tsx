import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ArrowLeft, Calculator, Eye, EyeOff, FolderTree, ImagePlus, Package, Pencil, Plus, Save, Star, Trash2 } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Doc, Id } from "../../../convex/_generated/dataModel";
import { useSeo } from "@/lib/seo";
import { cn, DELIVERY_LABEL, errorMessage, money, uploadFile, type Currency } from "@/lib/utils";
import { ProductIcon, ICON_KEYS } from "@/components/ProductIcon";
import { CATEGORY_ICONS, CategoryIcon } from "@/components/CategoryIcon";
import { Badge, Button, ButtonLink, EmptyState, Field, Input, Modal, PageLoader, Select, Skeleton, Table, Textarea, Toggle } from "@/components/ui";
import { AdminTitle } from "./AdminLayout";

/* ======================= Products list ======================= */

export function AdminProducts() {
  useSeo({ title: "Products · Admin", noindex: true });
  const products = useQuery(api.adminCatalog.listProducts);
  const toggle = useMutation(api.adminCatalog.toggleProduct);
  const del = useMutation(api.adminCatalog.deleteProduct);
  const [q, setQ] = useState("");
  const rows = (products ?? []).filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div>
      <AdminTitle title="Products" subtitle="Manage catalog, pricing, suppliers and delivery." actions={<ButtonLink to="/admin/products/new" icon={Plus}>Add product</ButtonLink>} />
      <div className="mb-4"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" className="max-w-sm" aria-label="Search" /></div>
      <div className="card overflow-hidden">
        {products === undefined ? <div className="p-5"><Skeleton className="h-40" /></div> : rows.length === 0 ? <EmptyState icon={Package} title="No products" action={<ButtonLink to="/admin/products/new">Add product</ButtonLink>} /> : (
          <Table head={["Product", "Category", "Price from", "Plans", "Stock", "Delivery", "Status", ""]}>
            {rows.map((p) => (
              <tr key={p._id} className="hover:bg-bg/60">
                <td className="px-4 py-3">
                  <Link to={`/admin/products/${p._id}`} className="flex items-center gap-3">
                    <ProductIcon iconKey={p.iconKey} imageUrl={p.imageUrl} size={36} />
                    <span>
                      <span className="block font-semibold hover:text-primary">{p.name}</span>
                      <span className="flex gap-1">{p.featured && <Badge tone="primary">Featured</Badge>}{p.isDemo && <Badge tone="warning">Demo</Badge>}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-3 text-muted">{p.categoryName}</td>
                <td className="px-4 py-3 font-semibold">{p.minPrice !== null ? money(p.minPrice, p.currency) : "—"}</td>
                <td className="px-4 py-3">{p.variantCount}</td>
                <td className="px-4 py-3">{p.stock === null ? <span className="text-muted">Unlimited</span> : <span className={cn("font-semibold", p.lowStock && "text-warning", p.stock === 0 && "text-danger")}>{p.stock}</span>}</td>
                <td className="px-4 py-3 text-xs text-muted">{DELIVERY_LABEL[p.deliveryType]}</td>
                <td className="px-4 py-3">{p.active ? <Badge tone="success" dot>Active</Badge> : <Badge dot>Inactive</Badge>}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => void toggle({ productId: p._id, field: "featured" })} className={cn("grid size-8 place-items-center rounded-lg hover:bg-bg", p.featured ? "text-warning" : "text-muted")} title="Toggle featured" aria-label="Toggle featured"><Star className={cn("size-4", p.featured && "fill-current")} /></button>
                    <button onClick={() => void toggle({ productId: p._id, field: "active" })} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-bg" title={p.active ? "Deactivate" : "Activate"} aria-label="Toggle active">{p.active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</button>
                    <Link to={`/admin/products/${p._id}`} className="grid size-8 place-items-center rounded-lg text-muted hover:bg-bg" aria-label="Edit"><Pencil className="size-4" /></Link>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Delete ${p.name}? Products with orders are archived instead.`)) return;
                        try {
                          const r = await del({ productId: p._id });
                          toast.success(r.archived ? "Product has orders — archived (deactivated) instead" : "Product deleted");
                        } catch (e) {
                          toast.error(errorMessage(e));
                        }
                      }}
                      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-danger/5 hover:text-danger"
                      aria-label="Delete"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

/* ======================= Product edit ======================= */

type ProductForm = {
  name: string; slug: string; shortDescription: string; description: string; categoryId: string; iconKey: string;
  features: string; requirements: string; terms: string; deliveryType: Doc<"products">["deliveryType"]; deliveryInstructions: string;
  badge: "" | NonNullable<Doc<"products">["badge"]>; featured: boolean; active: boolean; isDemo: boolean; allowQuantity: boolean; sortOrder: string; supplierId: string;
};

// stable fallbacks: a fresh `[]` each render would re-trigger effects that depend on these lists
const EMPTY_CATS: { _id: Id<"categories">; name: string }[] = [];
const EMPTY_SUPPLIERS: { _id: Id<"suppliers">; name: string }[] = [];

const emptyProduct: ProductForm = {
  name: "", slug: "", shortDescription: "", description: "", categoryId: "", iconKey: "chatgpt", features: "", requirements: "", terms: "",
  deliveryType: "manual", deliveryInstructions: "", badge: "", featured: false, active: true, isDemo: false, allowQuantity: false, sortOrder: "100", supplierId: "",
};

export function AdminProductEdit() {
  const { productId } = useParams();
  const isNew = productId === "new";
  const navigate = useNavigate();
  const product = useQuery(api.adminCatalog.getProduct, isNew ? "skip" : { productId: productId as Id<"products"> });
  const categoriesQ = useQuery(api.adminCatalog.listCategories);
  const suppliersQ = useQuery(api.suppliers.list);
  const categories = categoriesQ ?? EMPTY_CATS;
  const suppliers = suppliersQ ?? EMPTY_SUPPLIERS;
  const save = useMutation(api.adminCatalog.saveProduct);
  const [f, setF] = useState<ProductForm>(emptyProduct);
  const [busy, setBusy] = useState(false);
  const [variantModal, setVariantModal] = useState<null | "new" | Doc<"productVariants">>(null);
  useSeo({ title: "Edit product · Admin", noindex: true });

  useEffect(() => {
    if (product)
      setF({
        name: product.name, slug: product.slug, shortDescription: product.shortDescription, description: product.description, categoryId: product.categoryId,
        iconKey: product.iconKey, features: product.features.join("\n"), requirements: product.requirements.join("\n"), terms: product.terms,
        deliveryType: product.deliveryType, deliveryInstructions: product.deliveryInstructions, badge: product.badge ?? "", featured: product.featured,
        active: product.active, isDemo: product.isDemo, allowQuantity: product.allowQuantity, sortOrder: String(product.sortOrder), supplierId: product.supplierId ?? "",
      });
    else if (isNew && categories[0] && !f.categoryId) setF((s) => ({ ...s, categoryId: categories[0]._id }));
  }, [product, isNew, categories, f.categoryId]);

  if (!isNew && product === undefined) return <PageLoader />;
  if (!isNew && product === null) return <div className="card"><EmptyState icon={Package} title="Product not found" /></div>;

  const set = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => setF((s) => ({ ...s, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const id = await save({
        productId: isNew ? undefined : (productId as Id<"products">),
        name: f.name, slug: f.slug || undefined, shortDescription: f.shortDescription, description: f.description,
        categoryId: f.categoryId as Id<"categories">, iconKey: f.iconKey,
        features: f.features.split("\n"), requirements: f.requirements.split("\n"), terms: f.terms,
        deliveryType: f.deliveryType, deliveryInstructions: f.deliveryInstructions, badge: f.badge || undefined,
        featured: f.featured, active: f.active, isDemo: f.isDemo, allowQuantity: f.allowQuantity, sortOrder: Number(f.sortOrder) || 0,
        supplierId: (f.supplierId || undefined) as Id<"suppliers"> | undefined,
      });
      toast.success(isNew ? "Product created — now add a plan / price" : "Product saved");
      if (isNew) navigate(`/admin/products/${id}`, { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <Link to="/admin/products" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" /> Products</Link>
      <AdminTitle title={isNew ? "New product" : f.name || "Edit product"} />
      <form onSubmit={submit} className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <section className="card grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Name" htmlFor="pn"><Input id="pn" value={f.name} onChange={(e) => set("name", e.target.value)} required /></Field>
            <Field label="URL slug" hint="Leave empty to generate from name" htmlFor="ps"><Input id="ps" value={f.slug} onChange={(e) => set("slug", e.target.value)} placeholder="chatgpt-plus" /></Field>
            <Field label="Short description" className="sm:col-span-2" htmlFor="psd"><Input id="psd" value={f.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} required maxLength={160} /></Field>
            <Field label="Description" className="sm:col-span-2" htmlFor="pd"><Textarea id="pd" rows={4} value={f.description} onChange={(e) => set("description", e.target.value)} /></Field>
            <Field label="Features (one per line)" htmlFor="pf"><Textarea id="pf" rows={5} value={f.features} onChange={(e) => set("features", e.target.value)} /></Field>
            <Field label="Requirements (one per line)" htmlFor="pr"><Textarea id="pr" rows={5} value={f.requirements} onChange={(e) => set("requirements", e.target.value)} /></Field>
          </section>
          <section className="card grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Delivery type" htmlFor="pdt">
              <Select id="pdt" value={f.deliveryType} onChange={(e) => set("deliveryType", e.target.value as ProductForm["deliveryType"])}>
                {Object.entries(DELIVERY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label="Default supplier" htmlFor="psu">
              <Select id="psu" value={f.supplierId} onChange={(e) => set("supplierId", e.target.value)}>
                <option value="">None</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </Select>
            </Field>
            <Field label="Delivery instructions (shown to customers)" className="sm:col-span-2" htmlFor="pdi"><Textarea id="pdi" rows={3} value={f.deliveryInstructions} onChange={(e) => set("deliveryInstructions", e.target.value)} /></Field>
            <Field label="Terms & conditions" className="sm:col-span-2" htmlFor="pt"><Textarea id="pt" rows={3} value={f.terms} onChange={(e) => set("terms", e.target.value)} /></Field>
          </section>

          {!isNew && product && (
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div>
                  <h2 className="font-bold">Plans & pricing</h2>
                  <p className="text-xs text-muted">Purchase price, costs and commission are private — customers only see the selling price.</p>
                </div>
                <Button size="sm" icon={Plus} onClick={() => setVariantModal("new")}>Add plan</Button>
              </div>
              {product.variants.length === 0 ? <EmptyState icon={Calculator} title="No plans yet" text="Add at least one plan with a price so customers can buy this product." /> : (
                <Table head={["Plan", "Selling", "Purchase", "Costs", "Commission", "Net profit", "Stock", ""]}>
                  {product.variants.map((v) => (
                    <tr key={v._id} className={cn("hover:bg-bg/60", !v.active && "opacity-50")}>
                      <td className="px-4 py-3 font-semibold">{v.name}</td>
                      <td className="px-4 py-3 font-bold">{money(v.price, v.currency)}</td>
                      <td className="px-4 py-3 text-muted">{money(v.purchasePrice, v.currency)}</td>
                      <td className="px-4 py-3 text-muted">{money(v.additionalCosts, v.currency)}</td>
                      <td className="px-4 py-3 text-muted">{money(v.commission, v.currency)} <span className="text-[11px]">({v.commissionType}{v.commissionType === "percentage" ? ` ${v.commissionValue}%` : ""})</span></td>
                      <td className={cn("px-4 py-3 font-bold", v.netProfit >= 0 ? "text-success" : "text-danger")}>{money(v.netProfit, v.currency)}</td>
                      <td className="px-4 py-3">{v.stock === undefined ? <span className="text-muted">∞</span> : v.stock}</td>
                      <td className="px-4 py-3 text-right"><Button size="sm" variant="ghost" icon={Pencil} onClick={() => setVariantModal(v)}>Edit</Button></td>
                    </tr>
                  ))}
                </Table>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-5">
          <section className="card space-y-4 p-5">
            <div className="flex justify-center rounded-2xl bg-bg py-6"><ProductIcon iconKey={f.iconKey} imageUrl={product?.imageUrl} size={96} /></div>
            {isNew ? (
              <p className="text-xs text-muted">Save the product first, then you can upload its picture.</p>
            ) : (
              <ProductImageUpload productId={productId as Id<"products">} hasImage={Boolean(product?.imageUrl)} />
            )}
            <Field label={product?.imageUrl ? "Icon (used when there is no picture)" : "Icon"} htmlFor="pi">
              <Select id="pi" value={f.iconKey} onChange={(e) => set("iconKey", e.target.value)}>
                {ICON_KEYS.map((k) => <option key={k}>{k}</option>)}
              </Select>
            </Field>
            <Field label="Category" htmlFor="pc">
              <Select id="pc" value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)} required>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="Badge" htmlFor="pb">
              <Select id="pb" value={f.badge} onChange={(e) => set("badge", e.target.value as ProductForm["badge"])}>
                <option value="">None</option><option value="popular">Popular</option><option value="best_seller">Best Seller</option><option value="new">New</option><option value="hot">Hot</option>
              </Select>
            </Field>
            <Field label="Display order" hint="Lower numbers show first" htmlFor="po"><Input id="po" type="number" value={f.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} /></Field>
            <div className="space-y-3 border-t border-line pt-4">
              <Toggle checked={f.active} onChange={(v) => set("active", v)} label="Active (visible in store)" />
              <Toggle checked={f.featured} onChange={(v) => set("featured", v)} label="Featured on homepage" />
              <Toggle checked={f.allowQuantity} onChange={(v) => set("allowQuantity", v)} label="Allow quantity > 1" />
              <Toggle checked={f.isDemo} onChange={(v) => set("isDemo", v)} label="Mark as demo listing" />
            </div>
          </section>
          <Button type="submit" size="lg" icon={Save} loading={busy} className="w-full">{isNew ? "Create product" : "Save product"}</Button>
        </aside>
      </form>

      {!isNew && variantModal && <VariantModal productId={productId as Id<"products">} variant={variantModal === "new" ? null : variantModal} suppliers={suppliers} defaultSupplier={f.supplierId} onClose={() => setVariantModal(null)} />}
    </div>
  );
}

function ProductImageUpload({ productId, hasImage }: { productId: Id<"products">; hasImage: boolean }) {
  const getUrl = useMutation(api.adminCatalog.generateImageUploadUrl);
  const setImage = useMutation(api.adminCatalog.setProductImage);
  const [busy, setBusy] = useState(false);
  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return toast.error("Choose a PNG, JPG or WebP picture");
    if (file.size > 2 * 1024 * 1024) return toast.error("Picture must be 2 MB or smaller");
    setBusy(true);
    try {
      const storageId = await uploadFile(await getUrl(), file);
      await setImage({ productId, storageId: storageId as Id<"_storage"> });
      toast.success("Picture saved");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await setImage({ productId });
      toast.success("Picture removed");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <label className={cn("inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white transition hover:bg-primary-600", busy && "pointer-events-none opacity-60")}>
          <ImagePlus className="size-4" /> {busy ? "Uploading…" : hasImage ? "Change picture" : "Upload picture"}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {hasImage && <Button type="button" variant="ghost" icon={Trash2} disabled={busy} onClick={() => void remove()} className="text-danger!">Remove</Button>}
      </div>
      <p className="text-xs text-muted">PNG, JPG or WebP, up to 2 MB. Square pictures look best (for example 800×800).</p>
    </div>
  );
}

function VariantModal({ productId, variant, suppliers, defaultSupplier, onClose }: { productId: Id<"products">; variant: Doc<"productVariants"> | null; suppliers: { _id: Id<"suppliers">; name: string }[]; defaultSupplier: string; onClose: () => void }) {
  const save = useMutation(api.adminCatalog.saveVariant);
  const del = useMutation(api.adminCatalog.deleteVariant);
  const [v, setV] = useState({
    name: variant?.name ?? "1 Month",
    durationDays: variant?.durationDays?.toString() ?? "30",
    currency: (variant?.currency ?? "DZD") as Currency,
    price: variant?.price.toString() ?? "",
    originalPrice: variant?.originalPrice?.toString() ?? "",
    purchasePrice: variant?.purchasePrice.toString() ?? "",
    additionalCosts: variant?.additionalCosts.toString() ?? "0",
    commissionType: variant?.commissionType ?? ("fixed" as Doc<"productVariants">["commissionType"]),
    commissionValue: variant?.commissionValue.toString() ?? "0",
    supplierId: variant?.supplierId ?? defaultSupplier,
    unlimitedStock: variant ? variant.stock === undefined : true,
    stock: variant?.stock?.toString() ?? "0",
    lowStockThreshold: variant?.lowStockThreshold.toString() ?? "3",
    maxPerOrder: variant?.maxPerOrder.toString() ?? "1",
    sortOrder: variant?.sortOrder.toString() ?? "0",
    active: variant?.active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const n = (s: string) => Number(s) || 0;
  const purchase = n(v.purchasePrice), costs = n(v.additionalCosts), price = n(v.price);
  const commission = v.commissionType === "percentage" ? ((purchase + costs) * n(v.commissionValue)) / 100 : n(v.commissionValue);
  const suggested = purchase + costs + commission;
  const gross = price - purchase;
  const net = price - purchase - costs;
  const set = (k: keyof typeof v, val: string | boolean) => setV((s) => ({ ...s, [k]: val }));

  const submit = async () => {
    setBusy(true);
    try {
      await save({
        variantId: variant?._id, productId, name: v.name, durationDays: v.durationDays ? n(v.durationDays) : undefined, currency: v.currency,
        price, originalPrice: v.originalPrice ? n(v.originalPrice) : undefined, purchasePrice: purchase, additionalCosts: costs,
        commissionType: v.commissionType, commissionValue: n(v.commissionValue), supplierId: (v.supplierId || undefined) as Id<"suppliers"> | undefined,
        unlimitedStock: v.unlimitedStock, stock: n(v.stock), lowStockThreshold: n(v.lowStockThreshold), maxPerOrder: n(v.maxPerOrder) || 1, sortOrder: n(v.sortOrder), active: v.active,
      });
      toast.success("Plan saved");
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={variant ? `Edit plan — ${variant.name}` : "Add plan"} wide
      footer={<>
        {variant && <Button variant="ghost" className="mr-auto text-danger! hover:bg-danger/5" onClick={async () => { if (!window.confirm("Delete this plan?")) return; const r = await del({ variantId: variant._id }); toast.success(r.archived ? "Plan has orders — deactivated instead" : "Plan deleted"); onClose(); }}>Delete</Button>}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button loading={busy} onClick={submit} icon={Save}>Save plan</Button>
      </>}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Plan name" className="sm:col-span-2"><Input value={v.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Duration (days)" hint="Empty for lifetime"><Input type="number" value={v.durationDays} onChange={(e) => set("durationDays", e.target.value)} /></Field>
        <Field label="Currency"><Select value={v.currency} onChange={(e) => set("currency", e.target.value)}><option>DZD</option><option>USD</option><option>EUR</option></Select></Field>
        <Field label="Supplier"><Select value={v.supplierId} onChange={(e) => set("supplierId", e.target.value)}><option value="">None</option>{suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</Select></Field>
        <Field label="Display order"><Input type="number" value={v.sortOrder} onChange={(e) => set("sortOrder", e.target.value)} /></Field>
      </div>

      <div className="mt-5 rounded-2xl border border-line p-4">
        <p className="mb-3 flex items-center gap-2 text-sm font-bold"><Calculator className="size-4 text-primary" /> Pricing & profit</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Supplier purchase price"><Input type="number" min={0} value={v.purchasePrice} onChange={(e) => set("purchasePrice", e.target.value)} /></Field>
          <Field label="Additional costs"><Input type="number" min={0} value={v.additionalCosts} onChange={(e) => set("additionalCosts", e.target.value)} /></Field>
          <Field label="Commission type"><Select value={v.commissionType} onChange={(e) => set("commissionType", e.target.value)}><option value="fixed">Fixed amount</option><option value="percentage">Percentage of cost</option><option value="manual">Manual custom amount</option></Select></Field>
          <Field label={v.commissionType === "percentage" ? "Commission %" : "Commission amount"}><Input type="number" min={0} value={v.commissionValue} onChange={(e) => set("commissionValue", e.target.value)} /></Field>
          <Field label="Selling price" hint={<button type="button" className="font-semibold text-primary hover:underline" onClick={() => set("price", String(Math.round(suggested * 100) / 100))}>Use suggested: {money(suggested, v.currency)}</button>}>
            <Input type="number" min={0} value={v.price} onChange={(e) => set("price", e.target.value)} />
          </Field>
          <Field label="Original price (optional)" hint="Shown struck-through"><Input type="number" min={0} value={v.originalPrice} onChange={(e) => set("originalPrice", e.target.value)} /></Field>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-bg p-3 text-sm">
          <div><dt className="text-xs text-muted">Commission</dt><dd className="font-bold">{money(commission, v.currency)}</dd></div>
          <div><dt className="text-xs text-muted">Gross profit</dt><dd className="font-bold">{money(gross, v.currency)}</dd></div>
          <div><dt className="text-xs text-muted">Net profit</dt><dd className={cn("font-bold", net >= 0 ? "text-success" : "text-danger")}>{money(net, v.currency)}</dd></div>
        </dl>
        <p className="mt-2 text-[11px] text-muted">Gross = selling − purchase · Net = selling − purchase − additional costs</p>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3 flex flex-wrap gap-6">
          <Toggle checked={v.unlimitedStock} onChange={(x) => set("unlimitedStock", x)} label="Unlimited stock (made to order)" />
          <Toggle checked={v.active} onChange={(x) => set("active", x)} label="Plan active" />
        </div>
        {!v.unlimitedStock && !variant?.stock && variant?.stock !== 0 && <Field label="Initial stock"><Input type="number" min={0} value={v.stock} onChange={(e) => set("stock", e.target.value)} /></Field>}
        {!v.unlimitedStock && variant && variant.stock !== undefined && <p className="text-xs text-muted sm:col-span-3">Current stock: <b>{variant.stock}</b>. Change stock from the Inventory page so every change is logged.</p>}
        <Field label="Low-stock alert at"><Input type="number" min={0} value={v.lowStockThreshold} onChange={(e) => set("lowStockThreshold", e.target.value)} /></Field>
        <Field label="Max per order"><Input type="number" min={1} value={v.maxPerOrder} onChange={(e) => set("maxPerOrder", e.target.value)} /></Field>
      </div>
    </Modal>
  );
}

/* ======================= Categories ======================= */

export function AdminCategories() {
  useSeo({ title: "Categories · Admin", noindex: true });
  const cats = useQuery(api.adminCatalog.listCategories);
  const save = useMutation(api.adminCatalog.saveCategory);
  const del = useMutation(api.adminCatalog.deleteCategory);
  const [edit, setEdit] = useState<null | { categoryId?: Id<"categories">; name: string; slug: string; icon: string; description: string; sortOrder: string; active: boolean }>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!edit) return;
    setBusy(true);
    try {
      await save({ ...edit, slug: edit.slug || undefined, description: edit.description || undefined, sortOrder: Number(edit.sortOrder) || 0 });
      toast.success("Category saved");
      setEdit(null);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminTitle title="Categories" actions={<Button icon={Plus} onClick={() => setEdit({ name: "", slug: "", icon: "box", description: "", sortOrder: String(cats?.length ?? 0), active: true })}>Add category</Button>} />
      <div className="card overflow-hidden">
        {cats === undefined ? <div className="p-5"><Skeleton className="h-32" /></div> : cats.length === 0 ? <EmptyState icon={FolderTree} title="No categories" /> : (
          <Table head={["Category", "Slug", "Products", "Order", "Status", ""]}>
            {cats.map((c) => (
              <tr key={c._id} className="hover:bg-bg/60">
                <td className="px-4 py-3"><span className="flex items-center gap-3 font-semibold"><span className="grid size-9 place-items-center rounded-xl bg-primary-50 text-primary"><CategoryIcon icon={c.icon} className="size-4" /></span>{c.name}</span></td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{c.slug}</td>
                <td className="px-4 py-3">{c.productCount}</td>
                <td className="px-4 py-3">{c.sortOrder}</td>
                <td className="px-4 py-3">{c.active ? <Badge tone="success" dot>Active</Badge> : <Badge dot>Hidden</Badge>}</td>
                <td className="px-4 py-3 text-right">
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit({ categoryId: c._id, name: c.name, slug: c.slug, icon: c.icon, description: c.description ?? "", sortOrder: String(c.sortOrder), active: c.active })}>Edit</Button>
                  <Button size="sm" variant="ghost" icon={Trash2} className="text-danger" onClick={async () => { if (!window.confirm(`Delete ${c.name}?`)) return; try { await del({ categoryId: c._id }); toast.success("Deleted"); } catch (e) { toast.error(errorMessage(e)); } }} aria-label="Delete" />
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.categoryId ? "Edit category" : "New category"} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={submit}>Save</Button></>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Slug"><Input value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} placeholder="auto" /></Field>
            <Field label="Icon"><Select value={edit.icon} onChange={(e) => setEdit({ ...edit, icon: e.target.value })}>{Object.keys(CATEGORY_ICONS).map((k) => <option key={k}>{k}</option>)}</Select></Field>
            <Field label="Display order"><Input type="number" value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: e.target.value })} /></Field>
            <Field label="Description" className="sm:col-span-2"><Input value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <Toggle checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label="Visible in store" />
          </div>
        </Modal>
      )}
    </div>
  );
}
