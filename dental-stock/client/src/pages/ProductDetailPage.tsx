import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { productsApi, type Product } from "../api";
import { useLang } from "../i18n/LangContext";
import { ArrowLeft, MapPin, Pencil, Trash2, Plus, Minus, RefreshCw, Pin, User } from "lucide-react";
import ProductModal from "../components/ProductModal";
import ConfirmDialog from "../components/ConfirmDialog";
import { useToast } from "../components/Toast";
import AdjustModal from "../components/AdjustModal";
import Pagination from "../components/Pagination";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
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
  const { t } = useLang();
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

  const product = data?.product ?? null;
  const movements = data?.movements ?? [];
  const movPagination = data?.movementsPagination;

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["product", id] });
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["products-all"] });
  };

  const handleUpdate = async (data: Omit<Product, "id" | "createdAt" | "updatedAt">) => {
    await productsApi.update(parseInt(id!), data);
    invalidateAll();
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
  if (!product) return <div className="text-sand-500">Product not found.</div>;

  const isLow = product.quantity <= product.minQuantity;
  const fillPct = Math.min(100, (product.quantity / Math.max(product.minQuantity * 2, 1)) * 100);

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        to="/inventory"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-sand-500 hover:text-jade-700 transition-colors group reveal"
      >
        <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-1" /> {t.backToInventory}
      </Link>

      {/* Header card */}
      <div className="card p-6 reveal" style={{ ["--d" as any]: "60ms" }}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-semibold text-ink">{product.name}</h1>
              {product.pinned && <Pin size={15} className="text-jade-500 fill-current" />}
            </div>
            <div className="flex items-center gap-3 mt-2.5">
              <span className="badge-cat">{product.category}</span>
              <div className="flex items-center gap-1 text-sand-500 text-xs">
                <MapPin size={12} />
                <span>{product.location}</span>
              </div>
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
            <button onClick={() => setConfirmOpen(true)} className="btn-danger">
              <Trash2 size={14} /> {t.delete}
            </button>
          </div>
        </div>
        {product.notes && (
          <p className="text-sm text-sand-600 mt-4 bg-paper-soft border border-sand-200/70 px-4 py-2.5 rounded-xl">
            {product.notes}
          </p>
        )}
      </div>

      {/* Stock card */}
      <div className="card p-6 reveal" style={{ ["--d" as any]: "120ms" }}>
        <div className="flex items-end justify-between">
          <div>
            <p className="panel-title mb-2">{t.stock}</p>
            <div className="flex items-end gap-2">
              <span className={`font-display text-5xl font-semibold tnum ${isLow ? "text-coral-500" : "text-ink"}`}>
                {product.quantity}
              </span>
              <span className="text-sand-400 mb-1.5">{product.unit}</span>
            </div>
            <p className="text-xs text-sand-500 mt-1.5">
              {t.minThresholdLabel(product.minQuantity, product.unit)}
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
                        {config.label} <span className="tnum">{m.quantity}</span> {product.unit}
                        {userName && (
                          <span className="text-sand-400 font-normal ml-1.5 inline-flex items-center gap-1">
                            <User size={11} /> {t.byUser} {userName}
                          </span>
                        )}
                      </p>
                      {m.note && <p className="text-xs text-sand-400 truncate">{m.note}</p>}
                    </div>
                    <p className="text-xs text-sand-400 flex-shrink-0 tnum">{formatDate(m.createdAt)}</p>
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
