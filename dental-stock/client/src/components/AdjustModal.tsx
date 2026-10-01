import { useState, type FormEvent } from "react";
import { Plus, Minus, SlidersHorizontal } from "lucide-react";
import { type Product } from "../api";
import { useLang } from "../i18n/LangContext";
import Modal from "./Modal";
import { unitLabel } from "../units";

interface Props {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onAdjust: (type: "restock" | "use", quantity: number, note: string) => Promise<void>;
}

export default function AdjustModal({ open, product, onClose, onAdjust }: Props) {
  const { t } = useLang();
  const [type, setType] = useState<"restock" | "use">("use");
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (quantity <= 0) {
      setError(t.quantityError);
      return;
    }
    // The server checks this too, but its message is English-only
    if (product && type === "use" && quantity > product.quantity) {
      setError(t.notEnoughStock(quantity, product.quantity, unitLabel(t, product.unit, product.quantity)));
      return;
    }
    setLoading(true);
    setError("");
    try {
      await onAdjust(type, quantity, note);
      setQuantity(1);
      setNote("");
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.error ?? t.failedAdjust);
    } finally {
      setLoading(false);
    }
  };

  if (!product) return null;

  const projected = type === "use" ? product.quantity - quantity : product.quantity + quantity;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="max-w-sm"
      icon={<SlidersHorizontal size={16} />}
      title={t.adjustStock}
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 bg-paper-soft border border-sand-200/70 rounded-xl px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink truncate">{product.name}</p>
            <p className="text-xs text-sand-500 mt-0.5">{t.currentStock}</p>
          </div>
          <div className="text-right flex-shrink-0">
            <span className="font-display text-2xl font-semibold text-ink tnum">{product.quantity}</span>
            <span className="text-xs text-sand-400 ml-1">{unitLabel(t, product.unit, product.quantity)}</span>
          </div>
        </div>

        <div>
          <label className="label">{t.action}</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setType("use")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                type === "use"
                  ? "bg-coral-50 border-coral-200 text-coral-600 shadow-soft"
                  : "border-sand-200 text-sand-500 hover:bg-sand-100"
              }`}
            >
              <Minus size={15} /> {t.use}
            </button>
            <button
              type="button"
              onClick={() => setType("restock")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                type === "restock"
                  ? "bg-jade-50 border-jade-200 text-jade-700 shadow-soft"
                  : "border-sand-200 text-sand-500 hover:bg-sand-100"
              }`}
            >
              <Plus size={15} /> {t.restock}
            </button>
          </div>
        </div>

        <div>
          <label className="label">{t.quantity}</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-[42px] h-[42px] flex-shrink-0 flex items-center justify-center rounded-xl border border-sand-200 text-sand-500 hover:bg-sand-100 transition-colors"
            >
              <Minus size={15} />
            </button>
            <input
              type="number"
              min="1"
              className="input text-center tnum text-base font-semibold"
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              onFocus={(e) => e.target.select()}
            />
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="w-[42px] h-[42px] flex-shrink-0 flex items-center justify-center rounded-xl border border-sand-200 text-sand-500 hover:bg-sand-100 transition-colors"
            >
              <Plus size={15} />
            </button>
          </div>
          <p className="text-xs text-sand-500 mt-2 text-center">
            {t.newTotal}:{" "}
            <span className={`font-semibold tnum ${projected < 0 ? "text-coral-600" : "text-ink"}`}>
              {projected} {unitLabel(t, product.unit, projected)}
            </span>
          </p>
        </div>

        <div>
          <label className="label">{t.notes}</label>
          <input
            className="input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t.notePlaceholder}
          />
        </div>

        {error && (
          <p className="text-sm text-coral-600 bg-coral-50 border border-coral-100 px-3 py-2 rounded-xl">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-ghost">
            {t.cancel}
          </button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? t.saving : t.confirm}
          </button>
        </div>
      </form>
    </Modal>
  );
}
