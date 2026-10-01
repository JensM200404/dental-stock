import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Search, Package, LogOut, User, Shield, MapPin } from "lucide-react";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";

function Avatar({ firstName, lastName }: { firstName: string; lastName: string }) {
  const initials = `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase();
  return (
    <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0 bg-jade-400/20 text-jade-100 border border-jade-300/20">
      {initials}
    </div>
  );
}

export default function Layout() {
  const { logout, user } = useAuth();
  const { t, lang, setLang } = useLang();
  const location = useLocation();

  const navItems = [
    { to: "/", icon: Search, label: t.find },
    { to: "/inventory", icon: Package, label: t.inventory },
    { to: "/profile", icon: User, label: t.profile },
    ...(user?.role === "admin"
      ? [
          { to: "/admin/locations", icon: MapPin, label: t.locations },
          { to: "/admin/users", icon: Shield, label: t.adminUsers },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-screen grain">
      <div className="page-watermark select-none pointer-events-none">+</div>

      {/* Sidebar — deep ink rail */}
      <aside
        className="w-64 fixed h-full z-10 flex flex-col text-sand-100"
        style={{
          background: "linear-gradient(180deg, #0C2B28 0%, #0A2421 100%)",
          boxShadow: "0 24px 60px -20px rgba(10, 36, 33, 0.55)",
        }}
      >
        {/* glow accent */}
        <div
          className="absolute top-0 left-0 right-0 h-40 pointer-events-none opacity-60"
          style={{ background: "radial-gradient(circle at 30% 0%, rgba(47,180,137,0.22), transparent 70%)" }}
        />

        {/* Brand */}
        <div className="relative px-5 py-6">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0"
              style={{ background: "linear-gradient(135deg, #2FB489, #0E7D60)", boxShadow: "0 8px 20px -6px rgba(47,180,137,0.6)" }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-white">
                <path
                  d="M12 2C8 2 6 5 6 8c0 2 .5 3.5 1.5 5L9 20h6l1.5-7C17.5 11.5 18 10 18 8c0-3-2-6-6-6z"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M9 20h6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <p className="font-display text-lg font-semibold text-white leading-none tracking-tight">
                {t.appName}
              </p>
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-jade-300/80 mt-1.5">
                {t.appSubtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="relative flex-1 px-3 py-2 space-y-1">
          {navItems.map(({ to, icon: Icon, label }, i) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              style={{ animationDelay: `${i * 60 + 100}ms` }}
              className={({ isActive }) =>
                `reveal flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-all duration-200 relative group ${
                  isActive
                    ? "bg-white/10 text-white"
                    : "text-sand-300/80 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-jade-400 rounded-r-full" />
                  )}
                  <Icon
                    size={17}
                    className={`transition-transform duration-200 ${
                      isActive ? "text-jade-300" : "group-hover:scale-110 group-hover:text-jade-300"
                    }`}
                  />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="relative p-3 space-y-2.5 border-t border-white/10">
          {user && (
            <div className="flex items-center gap-3 px-2 py-1.5">
              <Avatar firstName={user.firstName} lastName={user.lastName} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate leading-none">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-[11px] text-sand-300/70 truncate mt-1">{user.email}</p>
              </div>
            </div>
          )}

          <div className="flex gap-1 p-1 rounded-xl bg-white/5">
            {(["en", "nl"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                  lang === l
                    ? "bg-jade-500 text-white shadow-jade"
                    : "text-sand-300/70 hover:text-white"
                }`}
              >
                {l === "en" ? "EN" : "NL"}
              </button>
            ))}
          </div>

          <button
            onClick={() => logout()}
            className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-sand-300/80 hover:bg-coral-500/15 hover:text-coral-200 transition-all duration-200 w-full group"
          >
            <LogOut size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
            {t.signOut}
          </button>
        </div>
      </aside>

      {/* Main canvas */}
      <main className="ml-64 flex-1 min-h-screen relative z-[1]">
        <div key={location.pathname} className="page-enter px-10 py-9">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
