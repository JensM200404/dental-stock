/**
 * Public page behind the invite link: /set-password?token=…
 * Checks the link first (so an expired one is explained before anyone types),
 * then lets the user choose a password and logs them in.
 */
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, LinkIcon } from "lucide-react";
import { authApi } from "../api";
import { useAuth } from "../AuthContext";
import { useLang } from "../i18n/LangContext";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";

const PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$/;

type LinkState = { status: "checking" } | { status: "invalid" } | { status: "valid"; firstName: string; email: string };

export default function SetPasswordPage() {
  const { t } = useLang();
  const { acceptInvite } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const [link, setLink] = useState<LinkState>(() => (token ? { status: "checking" } : { status: "invalid" }));
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    authApi
      .inviteInfo(token)
      .then((res) => setLink({ status: "valid", ...res.data }))
      .catch(() => setLink({ status: "invalid" }));
  }, [token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!PASSWORD_REGEX.test(password)) {
      setError(t.passwordHint);
      return;
    }
    if (password !== confirm) {
      setError(t.passwordsDontMatch);
      return;
    }
    setSaving(true);
    setError("");
    try {
      await acceptInvite(token, password);
      navigate("/", { replace: true });
    } catch (err: any) {
      // 410: used or expired in the meantime (e.g. a second tab)
      if (err?.response?.status === 410) setLink({ status: "invalid" });
      else setError(err?.response?.data?.error ?? t.toastError);
    } finally {
      setSaving(false);
    }
  };

  if (link.status === "checking")
    return (
      <AuthShell>
        <p className="text-sm text-sand-500 py-6 text-center">{t.checkingLink}</p>
      </AuthShell>
    );

  if (link.status === "invalid")
    return (
      <AuthShell>
        <div className="w-11 h-11 rounded-2xl bg-gold-50 border border-gold-100 flex items-center justify-center mb-4">
          <LinkIcon size={18} className="text-gold-500" />
        </div>
        <h2 className="font-display text-xl font-semibold text-ink mb-1">{t.inviteInvalidTitle}</h2>
        <p className="text-sm text-sand-500 mb-6">{t.inviteInvalidBody}</p>
        <Link to="/login" className="btn-primary w-full justify-center h-11">
          {t.goToLogin}
        </Link>
      </AuthShell>
    );

  return (
    <AuthShell>
      <h2 className="font-display text-xl font-semibold text-ink mb-0.5">{t.setPasswordTitle(link.firstName)}</h2>
      <p className="text-sm text-sand-500 mb-6">{t.setPasswordSubtitle}</p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label">{t.email}</label>
          {/* read-only, and lets password managers save the right username */}
          <input className="input !bg-sand-100 text-sand-600" value={link.email} readOnly autoComplete="username" />
        </div>
        <div>
          <label className="label">{t.newPassword}</label>
          <PasswordInput value={password} onChange={setPassword} autoComplete="new-password" />
          <p className="text-xs text-sand-400 mt-1.5">{t.passwordHint}</p>
        </div>
        <div>
          <label className="label">{t.confirmPassword}</label>
          <PasswordInput value={confirm} onChange={setConfirm} autoComplete="new-password" />
        </div>

        {error && (
          <div className="text-sm text-coral-700 bg-coral-50 border border-coral-100 px-3 py-2.5 rounded-xl animate-fade-in">
            {error}
          </div>
        )}

        <button type="submit" disabled={saving} className="btn-primary w-full justify-center h-11 mt-1 group">
          {saving ? (
            t.activating
          ) : (
            <>
              {t.activateAccount}
              <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
            </>
          )}
        </button>
      </form>
    </AuthShell>
  );
}
