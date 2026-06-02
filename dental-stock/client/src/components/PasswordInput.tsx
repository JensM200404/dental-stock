import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useLang } from "../i18n/LangContext";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  className?: string;
}

export default function PasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete,
  className,
}: Props) {
  const { t } = useLang();
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`input pr-11 ${className ?? ""}`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-lg text-sand-400 hover:text-ink hover:bg-sand-100 transition-colors"
        title={visible ? t.hidePassword : t.showPassword}
        tabIndex={-1}
      >
        {visible ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>
    </div>
  );
}
