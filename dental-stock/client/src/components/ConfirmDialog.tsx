import { AlertTriangle } from "lucide-react";
import { useLang } from "../i18n/LangContext";
import Modal from "./Modal";

interface Props {
  open: boolean;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmLabel?: string;
}

export default function ConfirmDialog({ open, message, onConfirm, onCancel, confirmLabel }: Props) {
  const { t } = useLang();

  return (
    <Modal open={open} onClose={onCancel} size="max-w-sm" bare>
      <div className="p-6">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 bg-coral-50 border border-coral-100 rounded-2xl flex items-center justify-center flex-shrink-0">
            <AlertTriangle size={19} className="text-coral-500" />
          </div>
          <div className="flex-1 pt-0.5">
            <h3 className="font-display text-base font-semibold text-ink leading-snug">{message}</h3>
            <p className="text-xs text-sand-500 mt-1">{t.cannotBeUndone}</p>
          </div>
        </div>
        <div className="flex gap-2 justify-end mt-6">
          <button onClick={onCancel} className="btn-ghost" autoFocus>
            {t.confirmCancel}
          </button>
          <button onClick={onConfirm} className="btn-danger">
            {confirmLabel ?? t.confirmDelete}
          </button>
        </div>
      </div>
    </Modal>
  );
}
