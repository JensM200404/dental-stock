import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useLang } from "../i18n/LangContext";

interface Props {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  /** tailwind max-width class, e.g. "max-w-lg" */
  size?: string;
  /** hide the default header (used by ConfirmDialog which has custom layout) */
  bare?: boolean;
}

export default function Modal({ open, onClose, title, icon, children, size = "max-w-lg", bare }: Props) {
  const { t } = useLang();
  // Escape to close + lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  // Rendered into <body> via a portal so it is never affected by transformed
  // ancestors (page/reveal animations) — guarantees true viewport centering.
  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 animate-backdrop-in"
      style={{ background: "rgba(20, 24, 22, 0.55)" }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div className={`card w-full ${size} animate-modal-in shadow-lift max-h-[90vh] overflow-y-auto`}>
        {!bare && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-sand-200/70 sticky top-0 bg-paper-card z-10">
            <div className="flex items-center gap-3 min-w-0">
              {icon && (
                <div className="w-9 h-9 rounded-xl bg-jade-50 border border-jade-100 flex items-center justify-center text-jade-600 flex-shrink-0">
                  {icon}
                </div>
              )}
              <h2 className="font-display text-lg font-semibold text-ink truncate">{title}</h2>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-sand-400 hover:text-ink hover:bg-sand-100 transition-colors flex-shrink-0"
              aria-label={t.close}
            >
              <X size={17} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body
  );
}
