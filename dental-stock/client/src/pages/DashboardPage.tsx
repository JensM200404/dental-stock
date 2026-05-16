import { useEffect, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { productsApi, type Product } from "../api";
import { useLang } from "../i18n/LangContext";
import { AlertTriangle, Package, CheckCircle, MapPin, ChevronRight, Pin, Search } from "lucide-react";

export default function DashboardPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  const fetchProducts = () =>
    productsApi.list().then((r) => { setProducts(r.data); setLoading(false); });

  useEffect(() => { fetchProducts(); }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const lowStock = products.filter((p) => p.quantity <= p.minQuantity);
  const outOfStock = products.filter((p) => p.quantity === 0);
  const pinned = products.filter((p) => p.pinned);

  const searchResults = search.trim().length > 0
    ? products.filter((p) =>
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase()) ||
        p.location.toLowerCase().includes(search.toLowerCase())
      ).slice(0, 6)
    : [];

  const handleUnpin = async (e: React.MouseEvent, id: number) => {
    e.preventDefault();
    await productsApi.pin(id);
    fetchProducts();
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-400">{t.loading}</div>;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{t.dashboard}</h1>
          <p className="text-slate-500 text-sm mt-1">{t.dashboardSubtitle}</p>
        </div>

        {/* Global search */}
        <div className="relative w-72 flex-shrink-0" ref={searchRef}>
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 z-10" />
          <input
            className="input pl-8 w-full"
            placeholder={t.searchAllProducts}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
          />

          {/* Dropdown results */}
          {searchFocused && search.trim().length > 0 && (
            <div className="absolute top-full mt-1 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden">
              {searchResults.length === 0 ? (
                <p className="px-4 py-3 text-sm text-slate-400">{t.noProductsFound}</p>
              ) : (
                <ul>
                  {searchResults.map((p) => {
                    const isLow = p.quantity <= p.minQuantity;
                    return (
                      <li key={p.id}>
                        <button
                          className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 transition-colors text-left"
                          onClick={() => { navigate(`/inventory/${p.id}`); setSearch(""); setSearchFocused(false); }}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-900 truncate">{p.name}</p>
                            <div className="flex items-center gap-1 text-xs text-slate-400">
                              <MapPin size={10} />{p.location}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className={`text-sm font-medium ${isLow ? "text-red-500" : "text-slate-600"}`}>
                              {p.quantity} {p.unit}
                            </span>
                            {isLow && <AlertTriangle size={12} className="text-amber-400" />}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-slate-500 font-medium">{t.totalProducts}</span>
            <Package size={16} className="text-slate-400" />
          </div>
          <p className="text-3xl font-semibold text-slate-900">{products.length}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-slate-500 font-medium">{t.lowStock}</span>
            <AlertTriangle size={16} className="text-amber-400" />
          </div>
          <p className="text-3xl font-semibold text-amber-500">{lowStock.length}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-slate-500 font-medium">{t.outOfStock}</span>
            <AlertTriangle size={16} className="text-red-400" />
          </div>
          <p className="text-3xl font-semibold text-red-500">{outOfStock.length}</p>
        </div>
      </div>

      {/* Pinned products */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
          <Pin size={15} className="text-sky-500" />
          <h2 className="font-medium text-slate-900">{t.pinnedProducts}</h2>
          {pinned.length > 0 && <span className="ml-auto text-xs text-slate-400">{pinned.length} {t.items}</span>}
        </div>
        {pinned.length === 0 ? (
          <div className="px-5 py-6 text-center">
            <p className="text-sm text-slate-500 font-medium">{t.noPinnedProducts}</p>
            <p className="text-xs text-slate-400 mt-1">{t.noPinnedProductsHint}</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pinned.map((p) => {
              const isLow = p.quantity <= p.minQuantity;
              return (
                <li key={p.id} className="flex items-center px-5 py-3.5 hover:bg-slate-50 transition-colors group">
                  <Link to={`/inventory/${p.id}`} className="flex-1 flex items-center min-w-0">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-slate-900 truncate">{p.name}</span>
                        {isLow && <span className="badge-low">{p.quantity === 0 ? t.badgeOut : t.badgeLow}</span>}
                      </div>
                      <div className="flex items-center gap-1 mt-0.5">
                        <MapPin size={11} className="text-slate-400" />
                        <span className="text-xs text-slate-400">{p.location}</span>
                      </div>
                    </div>
                    <div className="text-right mr-4">
                      <p className={`text-sm font-medium ${isLow ? "text-red-500" : "text-slate-700"}`}>
                        {p.quantity} {p.unit}
                      </p>
                      <p className="text-xs text-slate-400">min: {p.minQuantity}</p>
                    </div>
                    <ChevronRight size={14} className="text-slate-300 group-hover:text-slate-500 transition-colors" />
                  </Link>
                  <button
                    onClick={(e) => handleUnpin(e, p.id)}
                    className="ml-3 p-1.5 rounded-lg text-sky-400 hover:bg-sky-50 hover:text-sky-600 transition-colors flex-shrink-0"
                    title={t.unpin}
                  >
                    <Pin size={14} className="fill-current" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Low stock alerts */}
      {lowStock.length > 0 ? (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-500" />
            <h2 className="font-medium text-slate-900">{t.needsAttention}</h2>
            <span className="ml-auto text-xs text-slate-400">{lowStock.length} {t.items}</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {lowStock.map((p) => (
              <li key={p.id}>
                <Link to={`/inventory/${p.id}`} className="flex items-center px-5 py-3.5 hover:bg-slate-50 transition-colors group">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-slate-900 truncate">{p.name}</span>
                      {p.quantity === 0 && <span className="badge-low">{t.badgeOut}</span>}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <MapPin size={11} className="text-slate-400" />
                      <span className="text-xs text-slate-400">{p.location}</span>
                    </div>
                  </div>
                  <div className="text-right mr-4">
                    <p className="text-sm font-medium text-red-500">{p.quantity} {p.unit}</p>
                    <p className="text-xs text-slate-400">min: {p.minQuantity}</p>
                  </div>
                  <ChevronRight size={14} className="text-slate-300 group-hover:text-slate-500 transition-colors" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="card p-8 flex flex-col items-center text-center">
          <CheckCircle size={32} className="text-emerald-400 mb-3" />
          <p className="font-medium text-slate-900">{t.allStockGood}</p>
          <p className="text-sm text-slate-500 mt-1">{t.allStockGoodHint}</p>
        </div>
      )}

      {/* All products */}
      {products.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-medium text-slate-900">{t.allProducts}</h2>
            <Link to="/inventory" className="text-xs text-sky-500 hover:text-sky-600 font-medium">{t.manageInventory}</Link>
          </div>
          <ul className="divide-y divide-slate-100">
            {products.slice(0, 8).map((p) => (
              <li key={p.id}>
                <Link to={`/inventory/${p.id}`} className="flex items-center px-5 py-3 hover:bg-slate-50 transition-colors">
                  <div className="flex-1 flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-800">{p.name}</span>
                    <span className="badge-cat">{p.category}</span>
                    {p.pinned && <Pin size={11} className="text-sky-400 fill-current" />}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-slate-600">{p.quantity} {p.unit}</span>
                    {p.quantity <= p.minQuantity ? (
                      <span className="badge-low">{p.quantity === 0 ? t.badgeOut : t.badgeLow}</span>
                    ) : (
                      <span className="badge-ok">{t.badgeOk}</span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          {products.length > 8 && (
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100">
              <Link to="/inventory" className="text-xs text-sky-500 hover:text-sky-600 font-medium">{t.manageInventory}</Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
