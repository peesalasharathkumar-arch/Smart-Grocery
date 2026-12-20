import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Phone, Search, Star } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import type { ProductItem, ShopItem } from '../types';
import { ProductCard } from '../components/ProductCard';
import { ImageWithFallback } from '../components/ImageWithFallback';

export function ShopDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { lang, t, categories } = useApp();
  const [shop, setShop] = useState<ShopItem | null>(null);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('popular');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!slug) return;
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (category !== 'all') params.set('category', category);
        if (q.trim()) params.set('q', q.trim());
        params.set('sort', sort);
        const { data } = await api.get<{ shop: ShopItem; products: ProductItem[] }>(
          `/shops/${encodeURIComponent(slug)}/products?${params.toString()}`
        );
        if (active) {
          setShop(data.shop);
          setProducts(data.products || []);
        }
      } catch {
        if (active) setShop(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = window.setTimeout(load, 150);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [slug, category, q, sort]);

  if (!loading && !shop) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-20 text-center">
        <p className="text-base font-semibold text-[#1A1F1A]">Shop not found.</p>
        <Link to="/shops" className="text-sm text-[#2E7D32] hover:underline mt-2 inline-block">
          {t.viewAllShops}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
      <Link
        to="/shops"
        className="inline-flex items-center gap-1.5 text-sm text-[#566056] hover:text-[#1B5E20] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>{t.viewAllShops}</span>
      </Link>

      {shop && (
        <section className="bg-white rounded-2xl border border-[#E2E7E2] overflow-hidden mb-10 grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 bg-[#EEF3EE] aspect-[16/10] md:aspect-auto">
            <ImageWithFallback
              src={shop.imageUrl}
              alt={shop.shopName}
              kind="shop"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#2E7D32]">
              {shop.area}, {shop.city} · {shop.status}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1F1A] mt-1">
              {lang === 'te' ? shop.shopNameTe || shop.shopName : shop.shopName}
            </h1>
            <p className="text-sm text-[#566056] mt-2 max-w-xl leading-relaxed">
              {shop.description}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#566056]">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#2E7D32]" />
                {shop.address}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#2E7D32]" />
                {shop.openingHours || '7:00 AM – 10:00 PM'}
              </span>
              {shop.phone && (
                <span className="flex items-center gap-1.5 tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-[#2E7D32]" />
                  {shop.phone}
                </span>
              )}
              <span className="flex items-center gap-1 font-semibold text-[#1A1F1A] tabular-nums">
                <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                {shop.rating.toFixed(1)}
              </span>
            </div>
          </div>
        </section>
      )}

      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between mb-6">
        <div className="relative flex-1 max-w-sm">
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

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-6">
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
            onClick={() => setCategory(cat._id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              category === cat._id
                ? 'bg-[#2E7D32] text-white'
                : 'bg-white border border-[#E2E7E2] text-[#566056]'
            }`}
          >
            {lang === 'te' ? cat.nameTe : cat.nameEn}
          </button>
        ))}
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
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} showShopName={false} />
          ))}
        </div>
      )}
    </div>
  );
}
