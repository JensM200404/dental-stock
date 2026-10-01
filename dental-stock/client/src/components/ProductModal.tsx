import { useState, useEffect, type FormEvent } from "react";
import { X, Plus, Package } from "lucide-react";
import { type Product, type ProductInput, type Category, categoriesApi } from "../api";
import { useLang } from "../i18n/LangContext";
import Modal from "./Modal";
import { UNITS, unitLabel, type Unit } from "../units";

const MAX_QUANTITY = 1_000_000;
import LocationPicker from "./LocationPicker";


interface Props {
  open: boolean;
  onClose: () => void;
  onSave: (data: ProductInput) => Promise<void>;
  initial?: Product | null;
}

export default function ProductModal({ open, onClose, onSave, initial }: Props) {
  const { t } = useLang();
  const [form, setForm] = useState({
    name: "",
    categoryId: 0,
    quantity: 0,
    minQuantity: 5,
    unit: "pcs" as Unit,
    locationId: null as number | null,
    notes: "",
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [addingCat, setAddingCat] = useState(false);
  const [catLoading, setCatLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchCategories = () => categoriesApi.list().then((r) => setCategories(r.data));

  useEffect(() => {
    if (open) fetchCategories();
  }, [open]);

  useEffect(() => {
    if (initial) {
      setForm({
        name: initial.name,
        categoryId: initial.categoryId,
        quantity: initial.quantity,
        minQuantity: initial.minQuantity,
        unit: initial.unit,
        locationId: initial.locationId,
        notes: initial.notes ?? "",
      });
    } else {
      setForm({
        name: "",
        categoryId: 0,
        quantity: 0,
        minQuantity: 5,
        unit: "pcs",
        locationId: null,
        notes: "",
      });
    }
    setAddingCat(false);
    setNewCatName("");
    setError("");
  }, [initial, open]);

  useEffect(() => {
    if (categories.length > 0 && !form.categoryId) {
      setForm((f) => ({ ...f, categoryId: categories[0].id }));
    }
  }, [categories]);

  const set = (field: string, value: string | number) => setForm((f) => ({ ...f, [field]: value }));

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    setCatLoading(true);
    try {
      const res = await categoriesApi.create(newCatName.trim());
      await fetchCategories();
      setForm((f) => ({ ...f, categoryId: res.data.id }));
      setNewCatName("");
      setAddingCat(false);
    } catch (err: any) {
      if (err?.response?.status === 409) {
        const existing = categories.find(
          (c) => c.name.toLowerCase() === newCatName.trim().toLowerCase()
        );
        if (existing) setForm((f) => ({ ...f, categoryId: existing.id }));
        setNewCatName("");
        setAddingCat(false);
      }
    } finally {
      setCatLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || form.locationId === null) {
      setError(t.nameLocationRequired);
      return;
    }
    if (!form.categoryId) {
      setError(t.selectCategory);
      return;
    }
    // Same limits as the server (server/src/validation.ts)
    if (form.quantity > MAX_QUANTITY || form.minQuantity > MAX_QUANTITY) {
      setError(t.quantityTooLarge(MAX_QUANTITY));
      return;
    }
    setLoading(true);
    setError("");
    try {
      await onSave({
        name: form.name,
        categoryId: form.categoryId,
        quantity: form.quantity,
        minQuantity: form.minQuantity,
        unit: form.unit,
        locationId: form.locationId,
        notes: form.notes || null,
      });
      onClose();
    } catch {
      setError(t.failedSave);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="max-w-lg"
      icon={<Package size={17} />}
      title={initial ? t.editProductTitle : t.addProductTitle}
    >
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="label">{t.productName} *</label>
            <input
              className="input"
              value={form.name}
              maxLength={255}
              onChange={(e) => set("name", e.target.value)}
              placeholder={t.productNamePlaceholder}
              autoFocus
            />
          </div>

          <div className="col-span-2">
            <LocationPicker value={form.locationId} onChange={(id) => setForm((f) => ({ ...f, locationId: id }))} />
          </div>

          <div>
            <label className="label">{t.category}</label>
            {!addingCat ? (
              <div className="flex gap-2">
                <select
                  className="input"
                  value={form.categoryId}
                  onChange={(e) => set("categoryId", parseInt(e.target.value))}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setAddingCat(true)}
                  className="flex-shrink-0 w-[42px] flex items-center justify-center border border-sand-200 rounded-xl text-jade-600 hover:bg-jade-50 hover:border-jade-200 transition-colors"
                  title={t.addNewCategory}
                >
                  <Plus size={16} />
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  className="input"
                  value={newCatName}
                  maxLength={100}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder={t.newCategoryPlaceholder}
                  autoFocus
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddCategory())}
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={catLoading || !newCatName.trim()}
                  className="btn-primary flex-shrink-0"
                >
                  {catLoading ? t.adding : t.add}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddingCat(false);
                    setNewCatName("");
                  }}
                  className="flex-shrink-0 w-[42px] flex items-center justify-center border border-sand-200 rounded-xl text-sand-400 hover:bg-sand-100 transition-colors"
                >
                  <X size={15} />
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="label">{t.unit}</label>
            <select className="input" value={form.unit} onChange={(e) => set("unit", e.target.value as Unit)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {unitLabel(t, u)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">{t.quantity}</label>
            <input
              type="number"
              min="0"
              className="input tnum"
              value={form.quantity}
              onChange={(e) => set("quantity", Math.max(0, parseInt(e.target.value) || 0))}
            />
          </div>

          <div>
            <label className="label">{t.minThreshold}</label>
            <input
              type="number"
              min="0"
              className="input tnum"
              value={form.minQuantity}
              onChange={(e) => set("minQuantity", Math.max(0, parseInt(e.target.value) || 0))}
            />
          </div>

          <div className="col-span-2">
            <label className="label">{t.notes}</label>
            <textarea
              className="input resize-none"
              rows={2}
              value={form.notes}
              maxLength={2000}
              onChange={(e) => set("notes", e.target.value)}
              placeholder={t.notesPlaceholder}
            />
          </div>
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
            {loading ? t.saving : initial ? t.save : t.addProductTitle}
          </button>
        </div>
      </form>
    </Modal>
  );
}
