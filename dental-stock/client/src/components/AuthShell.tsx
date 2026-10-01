import type { ReactNode } from "react";
import { useLang } from "../i18n/LangContext";

/** Dark branded background + card used by the login and set-password pages. */
export default function AuthShell({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useLang();
  return (
    <div
      className="min-h-screen flex items-center justify-center relative overflow-hidden grain px-4"
      style={{ background: "linear-gradient(160deg, #0C2B28 0%, #0A2421 55%, #07332C 100%)" }}
    >
      {/* Floating aurora blobs */}
      <div
        className="absolute -top-24 -left-24 w-[28rem] h-[28rem] rounded-full opacity-40 blur-3xl"
        style={{
          background: "radial-gradient(circle, #2FB489, transparent 65%)",
          animation: "floatBlob 14s ease-in-out infinite",
        }}
      />
      <div
        className="absolute -bottom-32 -right-20 w-[32rem] h-[32rem] rounded-full opacity-25 blur-3xl"
        style={{
          background: "radial-gradient(circle, #DF5C44, transparent 65%)",
          animation: "floatBlob 18s ease-in-out infinite reverse",
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.07]"
        style={{
          backgroundImage: "radial-gradient(circle, #ffffff 1px, transparent 1px)",
          backgroundSize: "34px 34px",
        }}
      />

      <div className="relative w-full max-w-sm">
        {/* Brand mark above card */}
        <div className="flex flex-col items-center mb-7 reveal" style={{ ["--d" as any]: "60ms" }}>
          <div
            className="w-16 h-16 rounded-3xl flex items-center justify-center mb-4"
            style={{
              background: "linear-gradient(135deg, #2FB489, #0E7D60)",
              boxShadow: "0 14px 36px -8px rgba(47,180,137,0.65)",
            }}
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" className="text-white">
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
          <h1 className="font-display text-3xl font-semibold text-white tracking-tight">
            {t.appName}
          </h1>
          <p className="text-xs font-mono uppercase tracking-[0.25em] text-jade-300/80 mt-2">
            {t.appSubtitle}
          </p>
        </div>

        <div
          className="rounded-2.5xl p-7 reveal"
          style={{
            ["--d" as any]: "160ms",
            background: "rgba(251, 248, 241, 0.97)",
            boxShadow: "0 30px 70px -20px rgba(0,0,0,0.55)",
            border: "1px solid rgba(255,255,255,0.4)",
          }}
        >
          {children}

          <div className="flex gap-1.5 mt-6">
            {(["en", "nl"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all duration-200 ${
                  lang === l
                    ? "bg-ink text-white shadow-soft"
                    : "text-sand-500 hover:bg-sand-100 border border-sand-200"
                }`}
              >
                {l === "en" ? "English" : "Nederlands"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
