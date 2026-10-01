import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type User } from "../api";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import { useToast } from "../components/Toast";
import { Shield, ShieldOff, Trash2, Plus, Users, UserPlus, Send, Copy, Check, Clock } from "lucide-react";
import Pagination from "../components/Pagination";
import ConfirmDialog from "../components/ConfirmDialog";
import Modal from "../components/Modal";

function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, { day: "2-digit", month: "short", year: "numeric" });
}

function UserAvatar({ firstName, lastName }: { firstName: string; lastName: string }) {
  const colors = [
    "bg-jade-100 text-jade-700",
    "bg-gold-100 text-gold-600",
    "bg-coral-100 text-coral-600",
    "bg-ink-600/10 text-ink-700",
    "bg-sand-200 text-sand-700",
  ];
  const color = colors[(firstName.charCodeAt(0) + lastName.charCodeAt(0)) % colors.length];
  return (
    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 ${color}`}>
      {firstName[0]}
      {lastName[0]}
    </div>
  );
}

/** Shown once when an invite email couldn't be sent, so the admin can pass the link on. */
function InviteLinkModal({ url, onClose }: { url: string | null; onClose: () => void }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url ?? "");
      setCopied(true);
    } catch {
      /* clipboard blocked: the field is selectable */
    }
  };
  return (
    <Modal open={url !== null} onClose={onClose} size="max-w-md" icon={<Send size={16} />} title={t.inviteLinkTitle}>
      <div className="p-6 space-y-4">
        <p className="text-sm text-sand-600">{t.inviteLinkBody}</p>
        <input
          className="input font-mono text-xs"
          value={url ?? ""}
          readOnly
          onFocus={(e) => e.target.select()}
          aria-label={t.inviteLinkTitle}
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={copy} className="btn-ghost">
            {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? t.copied : t.copyLink}
          </button>
          <button type="button" onClick={onClose} className="btn-primary">
            {t.done}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function CreateUserModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (inviteUrl?: string) => void;
}) {
  const { t, lang } = useLang();
  const toast = useToast();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [loading, setLoading] = useState(false);
  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await adminApi.createUser({ ...form, lang });
      setForm({ firstName: "", lastName: "", email: "", phone: "" });
      if (res.data.emailSent) toast.success(t.toastUserCreated);
      onCreated(res.data.inviteUrl);
      onClose();
    } catch (err: any) {
      toast.error(err?.response?.data?.error ?? t.toastError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="max-w-md" icon={<UserPlus size={16} />} title={t.createUser}>
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">{t.firstName} *</label>
            <input className="input" value={form.firstName} maxLength={100} onChange={(e) => set("firstName", e.target.value)} placeholder="Jan" autoFocus />
          </div>
          <div>
            <label className="label">{t.lastName} *</label>
            <input className="input" value={form.lastName} maxLength={100} onChange={(e) => set("lastName", e.target.value)} placeholder="Janssen" />
          </div>
          <div className="col-span-2">
            <label className="label">{t.email} *</label>
            <input type="email" className="input" value={form.email} maxLength={255} onChange={(e) => set("email", e.target.value)} placeholder={t.emailPlaceholder} />
          </div>
          <div className="col-span-2">
            <label className="label">{t.phone}</label>
            <input className="input" value={form.phone} maxLength={50} onChange={(e) => set("phone", e.target.value)} placeholder={t.phonePlaceholder} />
          </div>
          <p className="col-span-2 text-xs text-sand-500 bg-jade-50/60 border border-jade-100 rounded-xl px-3.5 py-2.5">
            {t.inviteHint}
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="btn-ghost">
            {t.cancel}
          </button>
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? t.creatingUser : t.createUser}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { t, lang } = useLang();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmUser, setConfirmUser] = useState<User | null>(null);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<number | null>(null);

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

  const handleResendInvite = async (user: User) => {
    setResendingId(user.id);
    try {
      const res = await adminApi.resendInvite(user.id, lang);
      if (res.data.emailSent) toast.success(t.toastInviteSent);
      else setInviteUrl(res.data.inviteUrl ?? null);
    } catch {
      toast.error(t.toastError);
    } finally {
      setResendingId(null);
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

  if (isLoading)
    return (
      <div className="max-w-4xl space-y-5">
        <div className="skeleton h-9 w-56" />
        <div className="skeleton h-72 w-full" />
      </div>
    );

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex items-end justify-between reveal">
        <div>
          <p className="panel-title mb-1.5">{t.roleAdmin}</p>
          <h1 className="text-3xl font-semibold text-ink">{t.userManagement}</h1>
          <p className="text-sand-500 text-sm mt-1">
            {pagination?.total ?? 0} {t.allUsers.toLowerCase()}
          </p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus size={16} /> {t.createUser}
        </button>
      </div>

      <div className="card overflow-hidden reveal" style={{ ["--d" as any]: "80ms" }}>
        {users.length === 0 ? (
          <div className="p-12 flex flex-col items-center text-center">
            <div className="w-14 h-14 bg-sand-100 rounded-3xl flex items-center justify-center mb-3">
              <Users size={24} className="text-sand-300" />
            </div>
            <p className="font-display text-lg font-semibold text-ink">{t.noUsersYet}</p>
          </div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-sand-200/70 text-left bg-paper-soft/60">
                  <th className="px-6 py-3.5 panel-title font-semibold">{t.nameLabel}</th>
                  <th className="px-6 py-3.5 panel-title font-semibold">{t.email}</th>
                  <th className="px-6 py-3.5 panel-title font-semibold">{t.phone}</th>
                  <th className="px-6 py-3.5 panel-title font-semibold">{t.roleLabel}</th>
                  <th className="px-6 py-3.5 panel-title font-semibold">{t.memberSince}</th>
                  <th className="w-24"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200/60">
                {users.map((u) => {
                  const isMe = u.id === currentUser?.id;
                  return (
                    <tr key={u.id} className="hover:bg-paper-soft/60 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <UserAvatar firstName={u.firstName} lastName={u.lastName} />
                          <div>
                            <span className="font-semibold text-ink">
                              {u.firstName} {u.lastName}
                            </span>
                            {isMe && <span className="ml-2 badge-cat">{t.you}</span>}
                            {u.invitePending && (
                              <span className="ml-2 badge-low">
                                <Clock size={10} /> {t.invitePending}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-sand-500">{u.email}</td>
                      <td className="px-6 py-3.5 text-sand-500">{u.phone ?? "—"}</td>
                      <td className="px-6 py-3.5">
                        {u.role === "admin" ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-jade-50 text-jade-700 px-2 py-0.5 rounded-full border border-jade-100">
                            <Shield size={10} /> {t.roleAdmin}
                          </span>
                        ) : (
                          <span className="badge-cat">{t.roleUser}</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-sand-400 text-xs tnum">{formatDate(u.createdAt, t.locale)}</td>
                      <td className="pr-5">
                        {!isMe && (
                          <div className="flex gap-1 justify-end">
                            {u.invitePending && (
                              <button
                                onClick={() => handleResendInvite(u)}
                                disabled={resendingId === u.id}
                                className="p-2 rounded-lg text-gold-500 hover:bg-gold-50 transition-colors disabled:opacity-40"
                                title={t.resendInvite}
                                aria-label={t.resendInvite}
                              >
                                <Send size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => handleRoleChange(u)}
                              className={`p-2 rounded-lg transition-colors ${
                                u.role === "admin" ? "text-sand-400 hover:bg-sand-100" : "text-jade-500 hover:bg-jade-50"
                              }`}
                              title={u.role === "admin" ? t.demote : t.promote}
                            >
                              {u.role === "admin" ? <ShieldOff size={16} /> : <Shield size={16} />}
                            </button>
                            <button
                              onClick={() => setConfirmUser(u)}
                              className="p-2 rounded-lg text-coral-400 hover:bg-coral-50 transition-colors"
                              title={t.deleteUser}
                            >
                              <Trash2 size={16} />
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
          </>
        )}
      </div>

      <CreateUserModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(url) => {
          queryClient.invalidateQueries({ queryKey: ["admin-users"] });
          if (url) setInviteUrl(url);
        }}
      />
      <InviteLinkModal url={inviteUrl} onClose={() => setInviteUrl(null)} />
      <ConfirmDialog
        open={!!confirmUser}
        message={confirmUser ? t.confirmDeleteUser(`${confirmUser.firstName} ${confirmUser.lastName}`) : ""}
        onConfirm={handleDeleteConfirmed}
        onCancel={() => setConfirmUser(null)}
      />
    </div>
  );
}
