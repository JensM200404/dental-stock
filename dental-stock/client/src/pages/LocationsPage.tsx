/**
 * Admin page for storage locations (areas → spots), each named in English and Dutch.
 * Everything here talks to /api/locations; see docs/LOCATIONS.md.
 */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { MapPin, Plus, Pencil, Trash2, Check, X, Languages } from "lucide-react";
import { locationsApi, type LocationNode } from "../api";
import { useLang } from "../i18n/LangContext";
import { useToast } from "../components/Toast";
import ConfirmDialog from "../components/ConfirmDialog";
import { useLocationTree } from "../hooks";
import { nodeName } from "../location";

/** Same text in both languages usually means it was never translated (e.g. right after the migration). */
const untranslated = (n: LocationNode) => n.nameEn.trim().toLowerCase() === n.nameNl.trim().toLowerCase();

/** EN + NL name inputs with save/cancel; used for both adding and renaming. */
function NameForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  autoFocus = true,
}: {
  initial?: { nameEn: string; nameNl: string };
  submitLabel: string;
  onSubmit: (names: { nameEn: string; nameNl: string }) => Promise<void>;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const { t } = useLang();
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? "");
  const [nameNl, setNameNl] = useState(initial?.nameNl ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameEn.trim()) {
      setError(t.nameEnRequired);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSubmit({ nameEn: nameEn.trim(), nameNl: nameNl.trim() });
      if (!initial) {
        setNameEn("");
        setNameNl("");
      }
    } catch (err: any) {
      setError(err?.response?.status === 409 ? t.locationNameTaken : t.toastError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="animate-fade-in">
      <div className="flex gap-2 items-start">
        <div className="flex-1 grid grid-cols-2 gap-2">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-mono font-semibold text-sand-400">EN</span>
            <input
              autoFocus={autoFocus}
              className="input !py-2 !pl-10"
              placeholder={t.nameEnLabel}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && onCancel?.()}
            />
          </div>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-mono font-semibold text-sand-400">NL</span>
            <input
              className="input !py-2 !pl-10"
              placeholder={t.nameNlLabel}
              value={nameNl}
              onChange={(e) => setNameNl(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && onCancel?.()}
            />
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-primary !py-2">
          {initial ? <Check size={15} /> : <Plus size={15} />} {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-ghost !py-2 !px-2.5" aria-label={t.cancel}>
            <X size={15} />
          </button>
        )}
      </div>
      {error && <p className="text-xs text-coral-600 mt-1.5">{error}</p>}
    </form>
  );
}

/** One area or spot: shows both names, with rename + delete. */
function LocationRow({
  node,
  isArea,
  onChanged,
  onDelete,
}: {
  node: LocationNode;
  isArea: boolean;
  onChanged: () => void;
  onDelete: (node: LocationNode) => void;
}) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const inUse = node.productCount > 0 || node.children.length > 0;

  if (editing) {
    return (
      <div className={isArea ? "" : "pl-9"}>
        <NameForm
          initial={node}
          submitLabel={t.save}
          onCancel={() => setEditing(false)}
          onSubmit={async (names) => {
            await locationsApi.update(node.id, names);
            setEditing(false);
            onChanged();
            toast.success(t.toastLocationUpdated);
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 group/row min-h-9">
      {isArea ? (
        <div className="w-8 h-8 bg-jade-600 rounded-xl flex items-center justify-center shadow-jade flex-shrink-0">
          <MapPin size={15} className="text-white" />
        </div>
      ) : (
        <span className="w-8 flex justify-center text-sand-300 flex-shrink-0">└</span>
      )}
      <div className="flex-1 min-w-0 flex items-baseline gap-2 flex-wrap">
        <span className={isArea ? "font-display text-lg font-semibold text-ink" : "text-sm font-semibold text-ink"}>
          {nodeName(node, lang)}
        </span>
        {/* the other language, so admins can check both at a glance */}
        <span className="text-xs text-sand-400">
          <span className="font-mono">{lang === "nl" ? "EN" : "NL"}</span> {lang === "nl" ? node.nameEn : node.nameNl}
        </span>
        {untranslated(node) && (
          <span className="badge-low">
            <Languages size={10} /> {t.notTranslated}
          </span>
        )}
      </div>
      <span className="text-xs text-sand-400 tnum flex-shrink-0">
        {isArea && node.children.length > 0 && <>{t.spotsCount(node.children.length)} · </>}
        {t.productsCount(node.productCount)}
      </span>
      <div className="flex gap-1 opacity-60 group-hover/row:opacity-100 transition-opacity">
        <button
          onClick={() => setEditing(true)}
          className="p-1.5 rounded-lg text-sand-500 hover:text-jade-700 hover:bg-jade-50 transition-colors"
          title={t.rename}
          aria-label={t.rename}
        >
          <Pencil size={14} />
        </button>
        <button
          onClick={() => onDelete(node)}
          disabled={inUse}
          className="p-1.5 rounded-lg text-sand-500 hover:text-coral-600 hover:bg-coral-50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
          title={inUse ? t.deleteLocationBlocked : t.delete}
          aria-label={t.delete}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}

export default function LocationsPage() {
  const { t, lang } = useLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { tree, isLoading } = useLocationTree();
  const [addingSpotTo, setAddingSpotTo] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<LocationNode | null>(null);

  // Products embed their location names, so refresh those too after any change.
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["locations"] });
    queryClient.invalidateQueries({ queryKey: ["products-all"] });
    queryClient.invalidateQueries({ queryKey: ["product"] });
  };

  const untranslatedCount = tree.reduce(
    (n, a) => n + (untranslated(a) ? 1 : 0) + a.children.filter(untranslated).length,
    0
  );

  const handleDelete = async () => {
    if (!toDelete) return;
    const node = toDelete;
    setToDelete(null);
    try {
      await locationsApi.delete(node.id);
      refresh();
      toast.success(t.toastLocationDeleted);
    } catch (err: any) {
      toast.error(err?.response?.status === 409 ? t.deleteLocationBlocked : t.toastError);
    }
  };

  if (isLoading)
    return (
      <div className="max-w-4xl space-y-5">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-20 w-full" />
        <div className="skeleton h-48 w-full" />
      </div>
    );

  return (
    <div className="max-w-4xl space-y-6">
      <div className="reveal">
        <p className="panel-title mb-1.5">{t.roleAdmin}</p>
        <h1 className="text-3xl font-semibold text-ink">{t.locationsTitle}</h1>
        <p className="text-sand-500 text-sm mt-1">{t.locationsSubtitle}</p>
      </div>

      {untranslatedCount > 0 && (
        <div className="card px-5 py-3.5 flex items-center gap-3 border-gold-100 bg-gold-50/60 reveal" style={{ ["--d" as any]: "40ms" }}>
          <Languages size={17} className="text-gold-500 flex-shrink-0" />
          <p className="text-sm text-gold-600">{t.untranslatedHint(untranslatedCount)}</p>
        </div>
      )}

      {/* Add area */}
      <div className="card p-5 reveal" style={{ ["--d" as any]: "80ms" }}>
        <p className="panel-title mb-3">{t.addArea}</p>
        <NameForm
          submitLabel={t.add}
          autoFocus={false}
          onSubmit={async (names) => {
            await locationsApi.create(names);
            refresh();
            toast.success(t.toastLocationCreated);
          }}
        />
      </div>

      {tree.length === 0 ? (
        <p className="text-center text-sand-400 text-sm py-10">{t.noLocationsYet}</p>
      ) : (
        <div className="space-y-4">
          {tree.map((area, i) => (
            <section
              key={area.id}
              className="card p-5 space-y-3 reveal"
              style={{ ["--d" as any]: `${120 + i * 40}ms` }}
            >
              <LocationRow node={area} isArea onChanged={refresh} onDelete={setToDelete} />
              {area.children.length > 0 && (
                <div className="space-y-1.5 border-t border-sand-200/70 pt-3">
                  {area.children.map((spot) => (
                    <LocationRow key={spot.id} node={spot} isArea={false} onChanged={refresh} onDelete={setToDelete} />
                  ))}
                </div>
              )}
              {addingSpotTo === area.id ? (
                <div className="pl-9">
                  <NameForm
                    submitLabel={t.add}
                    onCancel={() => setAddingSpotTo(null)}
                    onSubmit={async (names) => {
                      await locationsApi.create({ ...names, parentId: area.id });
                      refresh();
                      toast.success(t.toastLocationCreated);
                    }}
                  />
                </div>
              ) : (
                <button
                  onClick={() => setAddingSpotTo(area.id)}
                  className="ml-11 inline-flex items-center gap-1 text-xs font-semibold text-sand-500 hover:text-jade-700 transition-colors"
                >
                  <Plus size={13} /> {t.addSpot}
                </button>
              )}
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        message={toDelete ? t.confirmDeleteLocation(nodeName(toDelete, lang)) : ""}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
