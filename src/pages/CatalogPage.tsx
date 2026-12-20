import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import type { ProductItem } from '../types';
import { ProductCard } from '../components/ProductCard';

export function CatalogPage() {
  const { lang, t, categories, shops } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [shopSlug, setShopSlug] = useState(searchParams.get('shop') || 'all');
  const [sort, setSort] = useState('popular');
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (category !== 'all') params.set('category', category);
        if (shopSlug !== 'all') params.set('shop', shopSlug);
        params.set('sort', sort);
        params.set('limit', '60');
        const { data } = await api.get<{ products: ProductItem[] }>(`/products?${params.toString()}`);
        if (active) setProducts(data.products || []);
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = window.setTimeout(load, 160);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [q, category, shopSlug, sort]);

  const resetAll = () => {
    setQ('');
    setCategory('all');
    setShopSlug('all');
    setSort('popular');
    setSearchParams({});
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-[#1A1F1A] tracking-tight">{t.catalogTitle}</h1>
        <p className="text-sm text-[#566056] mt-1.5">{t.catalogSub}</p>
      </div>

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7D877D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-10 pl-10 pr-4 rounded-lg border border-[#D4DDD4] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D32]/25 focus:border-[#2E7D32]"
          />
        </div>
        <select
          value={shopSlug}
          onChange={(e) => setShopSlug(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D4DDD4] bg-white text-sm text-[#1A1F1A]"
        >
          <option value="all">{t.allShops}</option>
          {shops.map((s) => (
            <option key={s._id} value={s.slug}>
              {lang === 'te' ? s.shopNameTe || s.shopName : s.shopName}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="h-10 px-3 rounded-lg border border-[#D4DDD4] bg-white text-sm text-[#1A1F1A]"
        >
          <option value="popular">{t.sortPopular}</option>
          <option value="price_asc">{t.sortPriceAsc}</option>
          <option value="price_desc">{t.sortPriceDesc}</option>
          <option value="newest">{t.sortNewest}</option>
        </select>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-8">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            category === 'all'
              ? 'bg-[#2E7D32] text-white'
              : 'bg-white border border-[#E2E7E2] text-[#566056]'
          }`}
        >
          {t.allCategories}
        </button>
        {categories.map((cat) => (
          <button
            key={cat._id}
            type="button"
            onClick={() => setCategory(cat.slug)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat.slug
                ? 'bg-[#2E7D32] text-white'
                : 'bg-white border border-[#E2E7E2] text-[#566056]'
            }`}
          >
            {lang === 'te' ? cat.nameTe : cat.nameEn}
          </button>
        ))}
      </div>

      <div className="mb-4 text-xs text-[#566056] tabular-nums">
        {products.length} {products.length === 1 ? 'item' : 'items'}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-[#E2E7E2] h-80 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E7E2] py-16 text-center">
          <p className="text-sm text-[#566056]">{t.noProductsFound}</p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-4 px-4 py-2 rounded-lg bg-[#E8F5E9] text-[#1B5E20] text-xs font-semibold cursor-pointer"
          >
            {t.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
