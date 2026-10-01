import { useLang } from "../i18n/LangContext";
import { stockState } from "../location";
import type { Product } from "../api";

export default function StockBadge({ product, showOk = false }: { product: Pick<Product, "quantity" | "minQuantity">; showOk?: boolean }) {
  const { t } = useLang();
  const state = stockState(product);
  if (state === "out") return <span className="badge-out">{t.badgeOut}</span>;
  if (state === "low") return <span className="badge-low">{t.badgeLow}</span>;
  return showOk ? <span className="badge-ok">{t.badgeOk}</span> : null;
}
