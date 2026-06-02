import { NavLink, Outlet } from "react-router-dom";
import { LayoutDashboard, Package, LogOut, User, Shield } from "lucide-react";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";

export default function Layout() {
  const { logout, user } = useAuth();
  const { t, lang, setLang } = useLang();

  const navItems = [
    { to: "/", icon: LayoutDashboard, label: t.dashboard },
    { to: "/inventory", icon: Package, label: t.inventory },
    { to: "/profile", icon: User, label: t.profile },
    ...(user?.role === "admin" ? [{ to: "/admin/users", icon: Shield, label: t.adminUsers }] : []),
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="w-56 bg-white border-r border-slate-200 flex flex-col fixed h-full z-10">
        <div className="p-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-sky-500 rounded-xl flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-white">
                <path
                  d="M12 2C8 2 6 5 6 8c0 2 .5 3.5 1.5 5L9 20h6l1.5-7C17.5 11.5 18 10 18 8c0-3-2-6-6-6z"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">{t.appName}</p>
              <p className="text-xs text-slate-400">{t.appSubtitle}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-sky-50 text-sky-600"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-1">
          {/* User info */}
          {user && (
            <div className="px-3 py-2 mb-1">
              <p className="text-xs font-medium text-slate-900 truncate">
                {user.firstName} {user.lastName}
              </p>
              <p className="text-xs text-slate-400 truncate">{user.email}</p>
            </div>
          )}

          {/* Language toggle */}
          <div className="flex gap-1 px-3 py-1">
            {(["en", "nl"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`flex-1 py-1 rounded-lg text-xs font-medium transition-colors ${
                  lang === l ? "bg-sky-500 text-white" : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                {l === "en" ? "EN" : "NL"}
              </button>
            ))}
          </div>

          <button
            onClick={() => logout()}
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors w-full"
          >
            <LogOut size={16} />
            {t.signOut}
          </button>
        </div>
      </aside>

      <main className="ml-56 flex-1 p-8">
        <Outlet />
      </main>
    </div>
  );
}
