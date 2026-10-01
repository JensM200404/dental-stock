import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLang } from "../i18n/LangContext";

interface Props {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPage: (page: number) => void;
}

export default function Pagination({ page, totalPages, total, limit, onPage }: Props) {
  const { t } = useLang();
  if (totalPages <= 1) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const pages: (number | "...")[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push("...");
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i);
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
  }

  return (
    <div className="flex items-center justify-between px-5 py-3.5 border-t border-sand-200/70 bg-paper-soft/50">
      <p className="text-xs text-sand-500 tnum font-mono">
        {from}–{to} <span className="text-sand-300">/</span> {total}
      </p>

      <div className="flex items-center gap-1">
        <button
          onClick={() => onPage(page - 1)}
          disabled={page === 1}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-sand-500 hover:bg-sand-200 hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          aria-label={t.previousPage}
        >
          <ChevronLeft size={15} />
        </button>

        {pages.map((p, i) =>
          p === "..." ? (
            <span
              key={`ellipsis-${i}`}
              className="w-8 h-8 flex items-center justify-center text-xs text-sand-300"
            >
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPage(p)}
              className={`w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold font-mono tnum transition-all ${
                p === page
                  ? "bg-ink text-white shadow-soft"
                  : "text-sand-600 hover:bg-sand-200 hover:text-ink"
              }`}
            >
              {p}
            </button>
          )
        )}

        <button
          onClick={() => onPage(page + 1)}
          disabled={page === totalPages}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-sand-500 hover:bg-sand-200 hover:text-ink disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          aria-label={t.nextPage}
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
