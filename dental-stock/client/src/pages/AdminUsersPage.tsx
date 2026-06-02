import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type User } from "../api";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import { useToast } from "../components/Toast";
import { Shield, ShieldOff, Trash2, Plus, X } from "lucide-react";
import Pagination from "../components/Pagination";
import ConfirmDialog from "../components/ConfirmDialog";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function CreateUserModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [loading, setLoading] = useState(false);

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await adminApi.createUser({ ...form, lang });
      setForm({ firstName: "", lastName: "", email: "", phone: "", password: "" });
      toast.success(t.toastUserCreated);
      onCreated();
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.error ?? t.toastError);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">{t.createUser}</h2>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">{t.firstName} *</label>
              <input
                className="input"
                value={form.firstName}
                onChange={(e) => set("firstName", e.target.value)}
                placeholder="Jan"
              />
            </div>
            <div>
              <label className="label">{t.lastName} *</label>
              <input
                className="input"
                value={form.lastName}
                onChange={(e) => set("lastName", e.target.value)}
                placeholder="Janssen"
              />
            </div>
            <div className="col-span-2">
              <label className="label">{t.email} *</label>
              <input
                type="email"
                className="input"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder={t.emailPlaceholder}
              />
            </div>
            <div className="col-span-2">
              <label className="label">{t.phone}</label>
              <input
                className="input"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder={t.phonePlaceholder}
              />
            </div>
            <div className="col-span-2">
              <label className="label">{t.tempPassword} *</label>
              <input
                type="password"
                className="input"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                placeholder="••••••••"
              />
              <p className="text-xs text-slate-400 mt-1">{t.passwordHint}</p>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost">
              {t.cancel}
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? t.creatingUser : t.createUser}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmUser, setConfirmUser] = useState<User | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users", page],
    queryFn: () => adminApi.users(page),
    select: (res) => res.data,
  });

  const users = data?.data ?? [];
  const pagination = data?.pagination;

  const handleRoleChange = async (user: User) => {
    try {
      await adminApi.changeRole(user.id, user.role === "admin" ? "user" : "admin");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success(t.toastRoleChanged);
    } catch {
      toast.error(t.toastError);
    }
  };

  const handleDeleteConfirmed = async () => {
    if (!confirmUser) return;
    try {
      await adminApi.deleteUser(confirmUser.id);
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success(t.toastUserDeleted);
    } catch {
      toast.error(t.toastError);
    } finally {
      setConfirmUser(null);
    }
  };

  const handleCreated = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  };

  if (isLoading)
    return <div className="flex items-center justify-center h-64 text-slate-400">{t.loading}</div>;

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t.userManagement}</h1>
          <p className="text-slate-500 text-sm mt-1">
            {pagination?.total ?? 0} {t.allUsers.toLowerCase()}
          </p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus size={15} /> {t.createUser}
        </button>
      </div>

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left">
              <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                Name
              </th>
              <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                {t.email}
              </th>
              <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                {t.phone}
              </th>
              <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                {t.roleLabel}
              </th>
              <th className="px-5 py-3 font-medium text-slate-500 text-xs uppercase tracking-wide">
                {t.memberSince}
              </th>
              <th className="w-24"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => {
              const isMe = u.id === currentUser?.id;
              return (
                <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900">
                        {u.firstName} {u.lastName}
                      </span>
                      {isMe && <span className="badge-cat text-xs">{t.you}</span>}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-500">{u.email}</td>
                  <td className="px-5 py-3.5 text-slate-500">{u.phone ?? "—"}</td>
                  <td className="px-5 py-3.5">
                    {u.role === "admin" ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium bg-sky-50 text-sky-600 px-2 py-0.5 rounded-full">
                        <Shield size={10} /> {t.roleAdmin}
                      </span>
                    ) : (
                      <span className="badge-cat">{t.roleUser}</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-slate-400 text-xs">{formatDate(u.createdAt)}</td>
                  <td className="pr-4">
                    {!isMe && (
                      <div className="flex gap-1 justify-end">
                        <button
                          onClick={() => handleRoleChange(u)}
                          className={`p-1.5 rounded-lg transition-colors ${u.role === "admin" ? "text-slate-400 hover:bg-slate-100" : "text-sky-400 hover:bg-sky-50"}`}
                          title={u.role === "admin" ? t.demote : t.promote}
                        >
                          {u.role === "admin" ? <ShieldOff size={15} /> : <Shield size={15} />}
                        </button>
                        <button
                          onClick={() => setConfirmUser(u)}
                          className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors"
                          title={t.deleteUser}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {pagination && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            limit={pagination.limit}
            onPage={setPage}
          />
        )}
      </div>

      <CreateUserModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={handleCreated}
      />

      <ConfirmDialog
        open={!!confirmUser}
        message={
          confirmUser ? t.confirmDeleteUser(`${confirmUser.firstName} ${confirmUser.lastName}`) : ""
        }
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setConfirmUser(null)}
      />
    </div>
  );
}
