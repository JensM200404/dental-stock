import { useState, type FormEvent } from "react";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import { Lock, Mail } from "lucide-react";
import { Link } from "react-router-dom";

export default function LoginPage() {
  const { login } = useAuth();
  const { t, lang, setLang } = useLang();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? t.incorrectPassword);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-50 to-slate-100">
      <div className="card p-8 w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 bg-sky-500 rounded-2xl flex items-center justify-center mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-white">
              <path
                d="M12 2C8 2 6 5 6 8c0 2 .5 3.5 1.5 5L9 20h6l1.5-7C17.5 11.5 18 10 18 8c0-3-2-6-6-6z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M9 20h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-900">{t.appName}</h1>
          <p className="text-sm text-slate-500 mt-1">{t.appSubtitle}</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label">{t.email}</label>
            <div className="relative">
              <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input pl-9"
                placeholder={t.emailPlaceholder}
                autoFocus
              />
            </div>
          </div>
          <div>
            <label className="label">{t.password}</label>
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input pl-9"
                placeholder={t.passwordPlaceholder}
              />
            </div>
          </div>
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full justify-center">
            {loading ? t.signingIn : t.signIn}
          </button>
        </form>
        <p className="text-center text-sm text-slate-500 mt-4">
          {t.noAccount}{" "}
          <Link to="/register" className="text-sky-500 hover:text-sky-600 font-medium">
            {t.register}
          </Link>
        </p>
        <div className="flex gap-1 mt-6">
          {(["en", "nl"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${lang === l ? "bg-sky-500 text-white" : "text-slate-400 hover:bg-slate-100"}`}
            >
              {l === "en" ? "English" : "Nederlands"}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
