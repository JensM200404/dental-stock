import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { authApi, movementsApi } from "../api";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import { useToast } from "../components/Toast";
import { User, Mail, Phone, Shield, Plus, Minus, RefreshCw, Pencil, Lock } from "lucide-react";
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
    // Reset form to current user values
    setForm({
      firstName: user?.firstName ?? "",
      lastName: user?.lastName ?? "",
      phone: user?.phone ?? "",
    });
    setEditOpen(true);
    setPwOpen(false);
  };

  const openPw = () => {
    // Always reset pw form when opening
    setPwForm({ currentPassword: "", newPassword: "" });
    setPwOpen(true);
    setEditOpen(false);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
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
    if (pwForm.currentPassword === pwForm.newPassword) {
      toast.error(t.passwordSameError);
      return;
    }
    setSaving(true);
    try {
      await authApi.changePassword(pwForm.currentPassword, pwForm.newPassword);
      toast.success(t.toastPasswordChanged);
      setPwOpen(false);
      setPwForm({ currentPassword: "", newPassword: "" });
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 401) {
        toast.error(t.incorrectCurrentPassword);
      } else {
        toast.error(err?.response?.data?.error ?? t.toastError);
      }
    } finally {
      setSaving(false);
    }
  };

  const typeConfig = {
    use: { label: t.used, color: "text-red-500", bg: "bg-red-50", icon: Minus },
    restock: { label: t.restocked, color: "text-emerald-600", bg: "bg-emerald-50", icon: Plus },
    adjustment: { label: t.adjusted, color: "text-sky-600", bg: "bg-sky-50", icon: RefreshCw },
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">{t.myProfile}</h1>

      <div className="card p-6">
        <div className="flex items-start justify-between mb-5">
          <h2 className="font-medium text-slate-900">{t.personalInfo}</h2>
          <div className="flex gap-2">
            <button onClick={openEdit} className={`btn-ghost ${editOpen ? "bg-slate-100" : ""}`}>
              <Pencil size={14} /> {t.editProfile}
            </button>
            <button onClick={openPw} className={`btn-ghost ${pwOpen ? "bg-slate-100" : ""}`}>
              <Lock size={14} /> {t.changePassword}
            </button>
          </div>
        </div>

        {!editOpen && !pwOpen && (
          <div className="grid grid-cols-2 gap-4">
            {[
              {
                icon: User,
                label: `${t.firstName} ${t.lastName}`,
                value: `${user?.firstName} ${user?.lastName}`,
              },
              { icon: Mail, label: t.email, value: user?.email },
              { icon: Phone, label: t.phone, value: user?.phone ?? "—" },
              {
                icon: Shield,
                label: t.roleLabel,
                value: user?.role === "admin" ? t.roleAdmin : t.roleUser,
              },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-3">
                <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Icon size={14} className="text-slate-500" />
                </div>
                <div>
                  <p className="text-xs text-slate-400">{label}</p>
                  <p className="text-sm font-medium text-slate-900">{value}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {editOpen && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">{t.firstName}</label>
                <input
                  className="input"
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">{t.lastName}</label>
                <input
                  className="input"
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                />
              </div>
              <div className="col-span-2">
                <label className="label">{t.phone}</label>
                <input
                  className="input"
                  value={form.phone}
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
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="label">{t.currentPassword}</label>
              <input
                type="password"
                className="input"
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, currentPassword: e.target.value }))}
                autoComplete="current-password"
              />
            </div>
            <div>
              <label className="label">{t.newPassword}</label>
              <input
                type="password"
                className="input"
                value={pwForm.newPassword}
                onChange={(e) => setPwForm((f) => ({ ...f, newPassword: e.target.value }))}
                autoComplete="new-password"
              />
              <p className="text-xs text-slate-400 mt-1">{t.passwordHint}</p>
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

      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-medium text-slate-900">{t.myMovements}</h2>
        </div>
        {movLoading ? (
          <p className="px-5 py-8 text-center text-slate-400 text-sm">{t.loading}</p>
        ) : movements.length === 0 ? (
          <p className="px-5 py-8 text-center text-slate-400 text-sm">{t.noMyMovements}</p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {movements.map((m) => {
                const config = typeConfig[m.type];
                const Icon = config.icon;
                return (
                  <li key={m.id} className="flex items-center gap-4 px-5 py-3.5">
                    <div
                      className={`w-7 h-7 rounded-lg ${config.bg} flex items-center justify-center flex-shrink-0`}
                    >
                      <Icon size={13} className={config.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800">
                        {config.label} {m.quantity} {m.productUnit} —{" "}
                        <span className="text-slate-500">{m.productName}</span>
                      </p>
                      {m.note && <p className="text-xs text-slate-400 truncate">{m.note}</p>}
                    </div>
                    <p className="text-xs text-slate-400 flex-shrink-0">
                      {formatDate(m.createdAt)}
                    </p>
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
