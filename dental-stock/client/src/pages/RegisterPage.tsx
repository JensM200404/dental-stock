import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import { Mail, Lock, User, Phone } from "lucide-react";

export default function RegisterPage() {
  const { register } = useAuth();
  const { t, lang, setLang } = useLang();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const set = (field: string, value: string) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      console.log(form);
      await register(form);
    } catch (err: any) {
      setError(err?.response?.data?.error ?? "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-sky-50 to-slate-100">
      <div className="card p-8 w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 bg-sky-500 rounded-2xl flex items-center justify-center mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-white">
              <path
                d="M12 2C8 2 6 5 6 8c0 2 .5 3.5 1.5 5L9 20h6l1.5-7C17.5 11.5 18 10 18 8c0-3-2-6-6-6z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 className="text-xl font-semibold text-slate-900">{t.createAccount}</h1>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">{t.firstName}</label>
              <div className="relative">
                <User
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  className="input pl-8"
                  value={form.firstName}
                  onChange={(e) => set("firstName", e.target.value)}
                  placeholder="Jan"
                />
              </div>
            </div>
            <div>
              <label className="label">{t.lastName}</label>
              <input
                className="input"
                value={form.lastName}
                onChange={(e) => set("lastName", e.target.value)}
                placeholder="Janssen"
              />
            </div>
          </div>
          <div>
            <label className="label">{t.email}</label>
            <div className="relative">
              <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                className="input pl-8"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder={t.emailPlaceholder}
              />
            </div>
          </div>
          <div>
            <label className="label">
              {t.phone} <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <div className="relative">
              <Phone
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                className="input pl-8"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                placeholder={t.phonePlaceholder}
              />
            </div>
          </div>
          <div>
            <label className="label">{t.password}</label>
            <div className="relative">
              <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                className="input pl-8"
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <p className="text-xs text-slate-400 mt-1">{t.passwordHint}</p>
          </div>
          {error && <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full justify-center mt-1"
          >
            {loading ? t.creatingAccount : t.createAccount}
          </button>
        </form>
        <p className="text-center text-sm text-slate-500 mt-4">
          {t.alreadyHaveAccount}{" "}
          <Link to="/login" className="text-sky-500 hover:text-sky-600 font-medium">
            {t.signIn}
          </Link>
        </p>
        <div className="flex gap-1 mt-4">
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
