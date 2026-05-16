import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi, type User } from "../api";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import { Shield, ShieldOff, Trash2 } from "lucide-react";
import Pagination from "../components/Pagination";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { t } = useLang();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-users", page],
    queryFn: () => adminApi.users(page),
    select: (res) => res.data,
  });

  const users = data?.data ?? [];
  const pagination = data?.pagination;

  const handleRoleChange = async (user: User) => {
    await adminApi.changeRole(user.id, user.role === "admin" ? "user" : "admin");
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  };

  const handleDelete = async (user: User) => {
    if (!confirm(t.deleteUserConfirm(`${user.firstName} ${user.lastName}`))) return;
    await adminApi.deleteUser(user.id);
    queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  };

  if (isLoading)
    return <div className="flex items-center justify-center h-64 text-slate-400">{t.loading}</div>;

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{t.userManagement}</h1>
        <p className="text-slate-500 text-sm mt-1">
          {pagination?.total ?? 0} {t.allUsers.toLowerCase()}
        </p>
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
                          onClick={() => handleDelete(u)}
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
    </div>
  );
}
