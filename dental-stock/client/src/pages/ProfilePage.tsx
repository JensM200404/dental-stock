import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { authApi, movementsApi } from "../api";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import { useToast } from "../components/Toast";
import { User, Mail, Phone, Shield, Plus, Minus, RefreshCw, Pencil, Lock, Calendar } from "lucide-react";
import Pagination from "../components/Pagination";
import PasswordInput from "../components/PasswordInput";
import LocationTag from "../components/LocationTag";
import { unitLabel } from "../units";
import { Link } from "react-router-dom";

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const [movPage, setMovPage] = useState(1);
  const [editOpen, setEditOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [form, setForm] = useState({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    phone: user?.phone ?? "",
  });
  const [pwForm, setPwForm] = useState({ currentPassword: "", newPassword: "" });
  const [saving, setSaving] = useState(false);

  const { data: movData, isLoading: movLoading } = useQuery({
    queryKey: ["my-movements", movPage],
    queryFn: () => movementsApi.mine(movPage),
    select: (res) => res.data,
  });

  const movements = movData?.data ?? [];
  const movPagination = movData?.pagination;

  const openEdit = () => {
    setForm({ firstName: user?.firstName ?? "", lastName: user?.lastName ?? "", phone: user?.phone ?? "" });
    setEditOpen(true);
    setPwOpen(false);
  };

  const openPw = () => {
    setPwForm({ currentPassword: "", newPassword: "" });
    setPwOpen(true);
    setEditOpen(false);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast.error(t.namesRequired);
      return;
    }
    setSaving(true);
    try {
      await authApi.updateMe(form);
      await refreshUser();
      toast.success(t.toastProfileUpdated);
      setEditOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error ?? t.toastError);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authApi.changePassword(pwForm.currentPassword, pwForm.newPassword);
      toast.success(t.toastPasswordChanged);
      setPwOpen(false);
      setPwForm({ currentPassword: "", newPassword: "" });
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401) toast.error(t.incorrectCurrentPassword);
      else toast.error(err?.response?.data?.error ?? t.toastError);
    } finally {
      setSaving(false);
    }
  };

  const typeConfig = {
    use: { label: t.used, color: "text-coral-500", bg: "bg-coral-50", icon: Minus },
    restock: { label: t.restocked, color: "text-jade-600", bg: "bg-jade-50", icon: Plus },
    adjustment: { label: t.adjusted, color: "text-ink-600", bg: "bg-sand-100", icon: RefreshCw },
  };

  const memberSince = user
    ? new Date(user.createdAt).toLocaleDateString(t.locale, { day: "2-digit", month: "short", year: "numeric" })
    : "";

  return (
    <div className="max-w-3xl space-y-6">
      <div className="reveal">
        <p className="panel-title mb-1.5">{t.profile}</p>
        <h1 className="text-3xl font-semibold text-ink">{t.myProfile}</h1>
        <p className="text-sand-500 text-sm mt-1">
          {t.memberSince} {memberSince}
        </p>
      </div>

      <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "60ms" }}>
        {/* Profile header */}
        <div
          className="px-6 py-6 border-b border-sand-200/70 flex items-center justify-between relative overflow-hidden"
          style={{ background: "linear-gradient(120deg, rgba(20,154,116,0.07), transparent 70%)" }}
        >
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: "linear-gradient(135deg, #2FB489, #0E7D60)", boxShadow: "0 10px 24px -8px rgba(47,180,137,0.55)" }}
            >
              <span className="text-white font-bold text-lg font-display">
                {user?.firstName[0]}
                {user?.lastName[0]}
              </span>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-ink">
                {user?.firstName} {user?.lastName}
              </p>
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full mt-1 ${
                  user?.role === "admin"
                    ? "bg-jade-50 text-jade-700 border border-jade-100"
                    : "bg-sand-100 text-sand-600"
                }`}
              >
                {user?.role === "admin" ? (
                  <>
                    <Shield size={10} /> {t.roleAdmin}
                  </>
                ) : (
                  t.roleUser
                )}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={openEdit} className={`btn-ghost text-xs px-3 py-2 ${editOpen ? "bg-sand-100 border-sand-300" : ""}`}>
              <Pencil size={13} /> {t.editProfile}
            </button>
            <button onClick={openPw} className={`btn-ghost text-xs px-3 py-2 ${pwOpen ? "bg-sand-100 border-sand-300" : ""}`}>
              <Lock size={13} /> {t.changePassword}
            </button>
          </div>
        </div>

        {!editOpen && !pwOpen && (
          <div className="px-6 py-6 grid grid-cols-2 gap-5 animate-fade-in">
            {[
              { icon: Mail, label: t.email, value: user?.email },
              { icon: Phone, label: t.phone, value: user?.phone ?? "—" },
              {
                icon: Calendar,
                label: t.memberSince,
                value: user
                  ? new Date(user.createdAt).toLocaleDateString(t.locale, { day: "2-digit", month: "long", year: "numeric" })
                  : "",
              },
              { icon: User, label: t.roleLabel, value: user?.role === "admin" ? t.roleAdmin : t.roleUser },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="w-9 h-9 bg-paper-soft rounded-xl flex items-center justify-center flex-shrink-0 border border-sand-200/70">
                  <Icon size={15} className="text-sand-400" />
                </div>
                <div>
                  <p className="text-xs text-sand-400 uppercase tracking-wide font-semibold">{label}</p>
                  <p className="text-sm font-semibold text-ink mt-0.5">{value}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {editOpen && (
          <form onSubmit={handleSaveProfile} className="px-6 py-6 space-y-4 animate-fade-in">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">{t.firstName}</label>
                <input className="input" maxLength={100} value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} />
              </div>
              <div>
                <label className="label">{t.lastName}</label>
                <input className="input" maxLength={100} value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} />
              </div>
              <div className="col-span-2">
                <label className="label">{t.phone}</label>
                <input
                  className="input"
                  value={form.phone}
                  maxLength={50}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder={t.phonePlaceholder}
                />
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setEditOpen(false)} className="btn-ghost">
                {t.cancel}
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? t.saving : t.save}
              </button>
            </div>
          </form>
        )}

        {pwOpen && (
          <form onSubmit={handleChangePassword} className="px-6 py-6 space-y-4 animate-fade-in">
            <div>
              <label className="label">{t.currentPassword}</label>
              <PasswordInput
                value={pwForm.currentPassword}
                onChange={(v) => setPwForm((f) => ({ ...f, currentPassword: v }))}
                autoComplete="current-password"
              />
            </div>
            <div>
              <label className="label">{t.newPassword}</label>
              <PasswordInput
                value={pwForm.newPassword}
                onChange={(v) => setPwForm((f) => ({ ...f, newPassword: v }))}
                autoComplete="new-password"
              />
              <p className="text-xs text-sand-400 mt-1.5">{t.passwordHint}</p>
            </div>
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => setPwOpen(false)} className="btn-ghost">
                {t.cancel}
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? t.saving : t.changePassword}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Movement history */}
      <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "120ms" }}>
        <div className="px-6 py-4 border-b border-sand-200/70 flex items-center justify-between">
          <h2 className="font-display font-semibold text-ink">{t.myMovements}</h2>
          {movPagination && (
            <span className="text-xs font-mono text-sand-500 bg-sand-100 px-2 py-0.5 rounded-full tnum">
              {movPagination.total}
            </span>
          )}
        </div>
        {movLoading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-12" />
            ))}
          </div>
        ) : movements.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-sand-400">{t.noMyMovements}</p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-sand-200/60">
              {movements.map((m) => {
                const config = typeConfig[m.type];
                const Icon = config.icon;
                return (
                  <li key={m.id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-paper-soft/60 transition-colors">
                    <div className={`w-8 h-8 rounded-xl ${config.bg} flex items-center justify-center flex-shrink-0`}>
                      <Icon size={14} className={config.color} />
                    </div>
                    <Link to={`/inventory/${m.productId}`} className="flex-1 min-w-0 group">
                      <p className="text-sm font-semibold text-ink">
                        {config.label} <span className="tnum">{m.quantity}</span> {unitLabel(t, m.productUnit, m.quantity)} —{" "}
                        <span className="text-sand-500 font-normal group-hover:text-jade-700 transition-colors">
                          {m.productName}
                        </span>
                      </p>
                      <div className="flex items-center gap-2 mt-1 min-w-0">
                        <LocationTag loc={m} size="sm" />
                        {m.note && <span className="text-xs text-sand-400 truncate">{m.note}</span>}
                      </div>
                    </Link>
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
                onPage={setMovPage}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
