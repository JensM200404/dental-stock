import { X, AlertTriangle } from "lucide-react";
import { useLang } from "../i18n/LangContext";

interface Props {
  open: boolean;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
}

export default function ConfirmDialog({ open, message, onConfirm, onCancel, confirmLabel }: Props) {
  const { t } = useLang();
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-sm p-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={18} className="text-red-500" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-900">{message}</p>
          </div>
          <button
            onClick={onCancel}
            className="text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0"
          >
            <X size={16} />
          </button>
        </div>
        <div className="flex gap-2 justify-end mt-5">
          <button onClick={onCancel} className="btn-ghost">
            {t.confirmCancel}
          </button>
          <button onClick={onConfirm} className="btn-danger">
            {confirmLabel ?? t.confirmDelete}
          </button>
        </div>
      </div>
    </div>
  );
}
