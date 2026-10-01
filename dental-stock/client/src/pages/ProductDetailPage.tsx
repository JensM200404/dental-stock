import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { productsApi, type Product, type ProductInput } from "../api";
import { useLang } from "../i18n/LangContext";
import { useAuth } from "../AuthContext";
import { ArrowLeft, MapPin, Pencil, Trash2, Plus, Minus, RefreshCw, Pin, User, ChevronRight } from "lucide-react";
import ProductModal from "../components/ProductModal";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/Toast";
import AdjustModal from "../components/AdjustModal";
import Pagination from "../components/Pagination";
import LocationTag from "../components/LocationTag";
import StockBadge from "../components/StockBadge";
import { areaName, spotName } from "../location";
import { unitLabel } from "../units";

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, lang } = useLang();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [movPage, setMovPage] = useState(1);
  const [pinLoading, setPinLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["product", id, movPage],
    queryFn: () => productsApi.get(parseInt(id!), movPage),
    select: (res) => res.data,
  });

  const { data: allProducts = [] } = useQuery({
    queryKey: ["products-all"],
    queryFn: () => productsApi.listAll(),
    select: (res) => res.data,
  });

  const product = data?.product ?? null;
  const movements = data?.movements ?? [];
  const movPagination = data?.movementsPagination;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["product", id] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["products-all"] });
  };

  const handleUpdate = async (data: ProductInput) => {
    await productsApi.update(parseInt(id!), data);
    invalidateAll();
    queryClient.invalidateQueries({ queryKey: ["locations"] });
    toast.success(t.toastProductUpdated);
  };

  const handleAdjust = async (type: "restock" | "use", quantity: number, note: string) => {
    await productsApi.adjust(parseInt(id!), { type, quantity, note });
    invalidateAll();
    toast.success(t.toastStockAdjusted);
  };

  const handlePin = async () => {
    if (!product) return;
    setPinLoading(true);
    try {
      await productsApi.pin(parseInt(id!));
      invalidateAll();
      toast.success(product.pinned ? t.toastUnpinned : t.toastPinned);
    } catch {
      toast.error(t.toastError);
    } finally {
      setPinLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await productsApi.delete(parseInt(id!));
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["products-all"] });
      queryClient.invalidateQueries({ queryKey: ["locations"] });
      toast.success(t.toastProductDeleted);
      navigate("/inventory");
    } catch {
      toast.error(t.toastError);
    }
  };

  const typeConfig = {
    use: { label: t.used, color: "text-coral-500", bg: "bg-coral-50", icon: Minus },
    restock: { label: t.restocked, color: "text-jade-600", bg: "bg-jade-50", icon: Plus },
    adjustment: { label: t.adjusted, color: "text-ink-600", bg: "bg-sand-100", icon: RefreshCw },
  };

  if (isLoading)
    return (
      <div className="max-w-3xl space-y-6">
        <div className="skeleton h-5 w-32" />
        <div className="skeleton h-28 w-full" />
        <div className="skeleton h-40 w-full" />
        <div className="skeleton h-48 w-full" />
      </div>
    );
  if (!product) return <div className="text-sand-500">{t.productNotFound}</div>;

  const isLow = product.quantity <= product.minQuantity;
  const fillPct = Math.min(100, (product.quantity / Math.max(product.minQuantity * 2, 1)) * 100);

  const others = allProducts.filter((p) => p.id !== product.id);
  const sameSpot = others.filter((p) => p.locationId === product.locationId);
  const sameAreaOther = others.filter((p) => p.areaId === product.areaId && p.locationId !== product.locationId);

  return (
    <div className="max-w-4xl space-y-6">
      <Link
        to="/inventory"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-sand-500 hover:text-jade-700 transition-colors group reveal"
      >
        <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-1" /> {t.backToInventory}
      </Link>

      {/* Location hero — the answer to "where is it?" comes first */}
      <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "60ms" }}>
        <div
          className="px-7 py-6 border-b border-jade-100 flex items-center gap-5"
          style={{ background: "linear-gradient(135deg, #E8F7F0 0%, #FBF8F1 100%)" }}
        >
          <div
            className="w-14 h-14 bg-jade-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-jade pin-drop pin-ping"
            style={{ ["--d" as any]: "160ms" }}
          >
            <MapPin size={26} className="text-white" />
          </div>
          <div className="min-w-0 reveal" style={{ ["--d" as any]: "220ms" }}>
            <p className="panel-title !text-jade-700 mb-1">{t.findItAt}</p>
            <LocationTag loc={product} size="lg" />
          </div>
        </div>

        <div className="px-7 py-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-ink">{product.name}</h1>
              {product.pinned && <Pin size={15} className="text-jade-500 fill-current" />}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <span className="badge-cat">{product.category}</span>
              <StockBadge product={product} />
            </div>
          </div>
          <div className="flex gap-2 flex-wrap justify-end">
            <button
              onClick={handlePin}
              disabled={pinLoading}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border transition-all ${
                product.pinned
                  ? "bg-jade-50 border-jade-200 text-jade-700 hover:bg-jade-100"
                  : "border-sand-200 text-sand-600 hover:bg-sand-100"
              }`}
            >
              <Pin size={14} className={product.pinned ? "fill-current" : ""} />
              {product.pinned ? t.unpin : t.pin}
            </button>
            <button onClick={() => setEditOpen(true)} className="btn-ghost">
              <Pencil size={14} /> {t.edit}
            </button>
            {/* Deleting also erases the stock history, so only admins can (enforced by the API too) */}
            {user?.role === "admin" && (
              <button onClick={() => setConfirmOpen(true)} className="btn-danger">
                <Trash2 size={14} /> {t.delete}
              </button>
            )}
          </div>
        </div>
        {product.notes && (
          <p className="text-sm text-sand-600 mx-7 mb-5 bg-paper-soft border border-sand-200/70 px-4 py-2.5 rounded-xl">
            {product.notes}
          </p>
        )}
      </div>

      <div className="grid grid-cols-5 gap-6 items-start">
      <div className="col-span-3 space-y-6">
      {/* Stock card */}
      <div className="card p-6 reveal" style={{ ["--d" as any]: "120ms" }}>
        <div className="flex items-end justify-between">
          <div>
            <p className="panel-title mb-2">{t.stock}</p>
            <div className="flex items-end gap-2">
              <span className={`font-display text-5xl font-semibold tnum ${isLow ? "text-coral-500" : "text-ink"}`}>
                {product.quantity}
              </span>
              <span className="text-sand-400 mb-1.5">{unitLabel(t, product.unit, product.quantity)}</span>
            </div>
            <p className="text-xs text-sand-500 mt-1.5">
              {t.minThresholdLabel(product.minQuantity, unitLabel(t, product.unit, product.minQuantity))}
            </p>
            {isLow && (
              <p className="text-xs text-coral-600 mt-1 font-semibold">
                ⚠ {product.quantity === 0 ? t.outOfStockLabel : t.belowThreshold}
              </p>
            )}
          </div>
          <button onClick={() => setAdjustOpen(true)} className="btn-primary">
            <Plus size={16} /> {t.adjustStock}
          </button>
        </div>
        <div className="mt-5">
          <div className="h-2.5 bg-sand-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full grow-bar ${isLow ? "bg-coral-400" : "bg-jade-500"}`}
              style={{ width: `${fillPct}%`, ["--d" as any]: "200ms" }}
            />
          </div>
        </div>
      </div>

      {/* History */}
      <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "180ms" }}>
        <div className="px-6 py-4 border-b border-sand-200/70">
          <h2 className="font-display font-semibold text-ink">{t.stockHistory}</h2>
          <p className="text-xs text-sand-400 mt-0.5">{t.stockHistoryHint}</p>
        </div>
        {movements.length === 0 ? (
          <p className="px-6 py-10 text-center text-sand-400 text-sm">{t.noMovements}</p>
        ) : (
          <>
            <ul className="divide-y divide-sand-200/60">
              {movements.map((m) => {
                const config = typeConfig[m.type];
                const Icon = config.icon;
                const userName = m.userName ? `${m.userName} ${m.userLastName ?? ""}`.trim() : null;
                return (
                  <li key={m.id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-paper-soft/60 transition-colors">
                    <div className={`w-8 h-8 rounded-xl ${config.bg} flex items-center justify-center flex-shrink-0`}>
                      <Icon size={14} className={config.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {config.label} <span className="tnum">{m.quantity}</span> {unitLabel(t, product.unit, m.quantity)}
                        {userName && (
                          <span className="text-sand-400 font-normal ml-1.5 inline-flex items-center gap-1">
                            <User size={11} /> {t.byUser} {userName}
                          </span>
                        )}
                      </p>
                      {m.note && <p className="text-xs text-sand-400 truncate">{m.note}</p>}
                    </div>
                    <p className="text-xs text-sand-400 flex-shrink-0 tnum">{formatDate(m.createdAt, t.locale)}</p>
                  </li>
                );
              })}
            </ul>
            {movPagination && (
              <Pagination
                page={movPagination.page}
                totalPages={movPagination.totalPages}
                total={movPagination.total}
                limit={movPagination.limit}
                onPage={(p) => setMovPage(p)}
              />
            )}
          </>
        )}
      </div>
      </div>

      {/* What else is stored nearby */}
      <aside className="col-span-2 space-y-6">
        <NearbyList title={t.alsoHere} items={sameSpot} empty={t.nothingElseHere} delay={140} />
        {sameAreaOther.length > 0 && (
          <NearbyList title={t.elsewhereInArea(areaName(product, lang))} items={sameAreaOther} showSpot delay={200} />
        )}
      </aside>
      </div>

      <ProductModal open={editOpen} onClose={() => setEditOpen(false)} onSave={handleUpdate} initial={product} />
      <AdjustModal open={adjustOpen} product={product} onClose={() => setAdjustOpen(false)} onAdjust={handleAdjust} />
      <ConfirmDialog
        open={confirmOpen}
        message={product ? t.confirmDeleteProduct(product.name) : ""}
        onConfirm={() => {
          setConfirmOpen(false);
          handleDelete();
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}

function NearbyList({
  title,
  items,
  empty,
  showSpot = false,
  delay,
}: {
  title: string;
  items: Product[];
  empty?: string;
  showSpot?: boolean;
  delay: number;
}) {
  const { t, lang } = useLang();
  const noSpotLabel = t.noSpot;
  return (
    <div className="card overflow-hidden reveal" style={{ ["--d" as any]: `${delay}ms` }}>
      <div className="px-5 py-3.5 border-b border-sand-200/70 flex items-center gap-2">
        <MapPin size={13} className="text-jade-600" />
        <h2 className="font-display font-semibold text-ink text-sm">{title}</h2>
        <span className="ml-auto text-xs font-mono text-sand-500 bg-sand-100 px-2 py-0.5 rounded-full tnum">
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-6 text-center text-sm text-sand-400">{empty}</p>
      ) : (
        <ul className="divide-y divide-sand-200/60 max-h-80 overflow-y-auto">
          {items.map((p, i) => (
            <li key={p.id} className="reveal-fast" style={{ ["--d" as any]: `${delay + 80 + i * 30}ms` }}>
              <Link
                to={`/inventory/${p.id}`}
                className="flex items-center gap-3 px-5 py-2.5 hover:bg-jade-50/40 transition-colors group"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-ink truncate group-hover:text-jade-700 transition-colors">
                    {p.name}
                  </p>
                  {showSpot && (
                    <p className="text-xs text-jade-700 font-semibold truncate">
                      {spotName(p, lang) ?? noSpotLabel}
                    </p>
                  )}
                </div>
                <StockBadge product={p} />
                <span className="text-xs text-sand-500 tnum flex-shrink-0">
                  {p.quantity} {unitLabel(t, p.unit, p.quantity)}
                </span>
                <ChevronRight size={14} className="text-sand-300 group-hover:text-jade-500 transition-colors" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
