import { createContext, useContext, useState, type ReactNode, useCallback } from "react";
import { Check, AlertCircle, X } from "lucide-react";
import { useLang } from "../i18n/LangContext";

interface Toast {
  id: number;
  type: "success" | "error";
  message: string;
}

interface ToastContextType {
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

let nextId = 0;
const DURATION = 4000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const [toasts, setToasts] = useState<Toast[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const add = useCallback(
    (type: "success" | "error", message: string) => {
      const id = ++nextId;
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => remove(id), DURATION);
    },
    [remove]
  );

  const success = useCallback((message: string) => add("success", message), [add]);
  const error = useCallback((message: string) => add("error", message), [add]);

  return (
    <ToastContext.Provider value={{ success, error }}>
      {children}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2.5 pointer-events-none">
        {toasts.map((toast) => {
          const ok = toast.type === "success";
          return (
            <div key={toast.id} className="pointer-events-auto animate-slide-in">
              <div className="relative flex items-center gap-3 pl-3 pr-2.5 py-3 rounded-xl bg-paper-card shadow-lift border border-sand-200/70 text-sm font-medium max-w-xs overflow-hidden">
                <span
                  className="absolute left-0 top-0 bottom-0 w-1"
                  style={{ background: ok ? "#149A74" : "#DF5C44" }}
                />
                <div
                  className="absolute bottom-0 left-0 h-[3px]"
                  style={{
                    background: ok ? "#62CFA8" : "#E97C66",
                    animation: `progressBar ${DURATION}ms linear forwards`,
                  }}
                />
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    ok ? "bg-jade-50 text-jade-600" : "bg-coral-50 text-coral-600"
                  }`}
                >
                  {ok ? <Check size={15} /> : <AlertCircle size={15} />}
                </div>
                <span className="flex-1 leading-snug text-ink">{toast.message}</span>
                <button
                  onClick={() => remove(toast.id)}
                  className="text-sand-400 hover:text-ink transition-colors flex-shrink-0 p-1 rounded-lg hover:bg-sand-100"
                  aria-label={t.dismiss}
                >
                  <X size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
