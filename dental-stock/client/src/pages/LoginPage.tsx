import { useState, useRef, useEffect, type FormEvent } from "react";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import { Mail, ArrowRight } from "lucide-react";
import PasswordInput from "../components/PasswordInput";
import AuthShell from "../components/AuthShell";

export default function LoginPage() {
  const { login } = useAuth();
  const { t } = useLang();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(email, password);
    } catch (err: any) {
      if (!mountedRef.current) return;
      const serverMsg = err?.response?.data?.error ?? "";
      if (err?.response?.status === 429 || serverMsg.toLowerCase().includes("too many")) {
        setError(t.tooManyRequests);
      } else {
        setError(serverMsg || t.incorrectPassword);
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  return (
    <AuthShell>
      <h2 className="font-display text-xl font-semibold text-ink mb-0.5">{t.welcomeBack}</h2>
      <p className="text-sm text-sand-500 mb-6">{t.signInToContinue}</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">{t.email}</label>
          <div className="relative">
            <Mail
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sand-400 pointer-events-none"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input pl-10"
              placeholder={t.emailPlaceholder}
              autoFocus
            />
          </div>
        </div>

        <div>
          <label className="label">{t.password}</label>
          <PasswordInput
            value={password}
            onChange={setPassword}
            placeholder={t.passwordPlaceholder}
            autoComplete="current-password"
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 text-sm text-coral-700 bg-coral-50 border border-coral-100 px-3 py-2.5 rounded-xl animate-fade-in">
            <span className="mt-0.5 flex-shrink-0">⚠</span>
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="btn-primary w-full justify-center h-11 mt-1 group"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                />
              </svg>
              {t.signingIn}
            </span>
          ) : (
            <>
              {t.signIn}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
