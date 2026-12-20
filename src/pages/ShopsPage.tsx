import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Search, Star } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import type { ShopItem } from '../types';
import { ImageWithFallback } from '../components/ImageWithFallback';

export function ShopsPage() {
  const { lang, t } = useApp();
  const [shops, setShops] = useState<ShopItem[]>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [area, setArea] = useState('all');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        if (area !== 'all') params.set('area', area);
        const { data } = await api.get<{ shops: ShopItem[]; areas: string[] }>(
          `/shops?${params.toString()}`
        );
        if (active) {
          setShops(data.shops || []);
          if (data.areas?.length) setAreas(data.areas);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = window.setTimeout(load, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [area, q]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-[#1A1F1A] tracking-tight">{t.shopsTitle}</h1>
        <p className="text-sm text-[#566056] mt-1.5">{t.shopsSub}</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#7D877D] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.searchShopsPlaceholder}
            className="w-full h-10 pl-10 pr-4 rounded-lg border border-[#D4DDD4] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2E7D32]/25 focus:border-[#2E7D32]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setArea('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              area === 'all'
                ? 'bg-[#2E7D32] text-white'
                : 'bg-white border border-[#E2E7E2] text-[#566056] hover:text-[#1A1F1A]'
            }`}
          >
            {t.filterAllAreas}
          </button>
          {areas.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setArea(item)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                area === item
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-white border border-[#E2E7E2] text-[#566056] hover:text-[#1A1F1A]'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-[#E2E7E2] h-72 animate-pulse" />
          ))}
        </div>
      ) : shops.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E7E2] py-16 text-center">
          <p className="text-sm text-[#566056]">{t.noShopsFound}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {shops.map((shop) => (
            <article
              key={shop._id}
              className="group bg-white rounded-xl border border-[#E2E7E2] overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="aspect-[16/10] bg-[#F1F5F1] overflow-hidden">
                <ImageWithFallback
                  src={shop.imageUrl}
                  alt={shop.shopName}
                  kind="shop"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-[#1A1F1A]">
                      {lang === 'te' ? shop.shopNameTe || shop.shopName : shop.shopName}
                    </h2>
                    <p className="text-xs text-[#566056] mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {shop.area}, {shop.city}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#1A1F1A] tabular-nums shrink-0">
                    <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                    <span>{shop.rating.toFixed(1)}</span>
                  </div>
                </div>

                <p className="text-sm text-[#566056] mt-3 line-clamp-2 flex-1">
                  {shop.description}
                </p>

                <div className="mt-4 pt-3 border-t border-[#F0F3F0] flex items-center justify-between gap-3">
                  <span className="text-xs text-[#566056] tabular-nums">
                    {shop.productCount ?? 0} products · {shop.deliveryMinutes || '25–35 min'}
                  </span>
                  <Link
                    to={`/shops/${shop.slug}`}
                    className="px-4 py-1.5 rounded-lg bg-[#E8F5E9] text-[#1B5E20] text-xs font-semibold hover:bg-[#2E7D32] hover:text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    {t.viewShop}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
