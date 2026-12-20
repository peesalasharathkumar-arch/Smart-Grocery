import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import type { ProductItem } from '../types';
import { ProductCard } from '../components/ProductCard';
import { ImageWithFallback } from '../components/ImageWithFallback';

const HERO_IMAGE = '/src/assets/images/hero_smart_grocery_1797754359126.jpg';

export function HomePage() {
  const { lang, t, categories, shops } = useApp();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (selectedCategory !== 'all') params.set('category', selectedCategory);
        params.set('limit', '9');
        const { data } = await api.get<{ products: ProductItem[] }>(`/products?${params.toString()}`);
        if (active) setProducts(data.products || []);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [selectedCategory]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/catalog?q=${encodeURIComponent(trimmed)}` : '/catalog');
  };

  return (
    <div>
      {/* Section 1: Editorial Split Hero */}
      <section className="bg-white border-b border-[#E2E7E2]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-semibold text-[#2E7D32] tracking-wide mb-3">
              {t.heroKicker}
            </p>
            <h1 className="text-[clamp(2.1rem,3.8vw,3.35rem)] font-bold leading-[1.08] tracking-tight text-[#1A1F1A]">
              {t.heroTitle}
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-[#566056] max-w-xl">
              {t.heroSubtitle}
            </p>

            <form onSubmit={handleSearch} className="mt-7 flex items-center gap-2 max-w-lg">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#7D877D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full h-11 pl-10 pr-4 rounded-lg border border-[#D4DDD4] bg-[#F8FAF8] text-sm text-[#1A1F1A] placeholder:text-[#7D877D] focus:outline-none focus:ring-2 focus:ring-[#2E7D32]/25 focus:border-[#2E7D32]"
                />
              </div>
              <button
                type="submit"
                className="h-11 px-5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.heroCtaPrimary}
              </button>
            </form>

            <div className="mt-6 flex items-center gap-6 text-sm font-medium">
              <Link
                to="/shops"
                className="text-[#1B5E20] hover:underline flex items-center gap-1.5"
              >
                <span>{t.viewAllShops}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/catalog" className="text-[#566056] hover:text-[#1A1F1A]">
                {t.heroCtaSecondary}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden bg-[#EEF3EE] aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[380px]">
              <ImageWithFallback
                src={HERO_IMAGE}
                alt="Fresh Warangal vegetables, mangoes, milk, and rice"
                kind="hero"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Warangal Shops */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-2xl font-bold text-[#1A1F1A] tracking-tight">
              {t.featuredShopsTitle}
            </h2>
            <p className="text-sm text-[#566056] mt-1">{t.featuredShopsSub}</p>
          </div>
          <Link
            to="/shops"
            className="text-sm font-semibold text-[#2E7D32] hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {t.viewAllShops}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {shops.slice(0, 4).map((shop) => (
            <Link
              key={shop._id}
              to={`/shops/${shop.slug}`}
              className="group bg-white rounded-xl border border-[#E2E7E2] overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="aspect-[4/3] bg-[#F1F5F1] overflow-hidden">
                <ImageWithFallback
                  src={shop.imageUrl}
                  alt={shop.shopName}
                  kind="shop"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <h3 className="text-base font-semibold text-[#1A1F1A] group-hover:text-[#2E7D32] transition-colors">
                  {lang === 'te' ? shop.shopNameTe || shop.shopName : shop.shopName}
                </h3>
                <p className="text-xs text-[#566056] mt-1">
                  {shop.area} · {shop.deliveryMinutes || '25–35 min'} ·{' '}
                  <span className="tabular-nums">{shop.productCount ?? 0}</span> items
                </p>
                <p className="text-xs text-[#6A756A] mt-2 line-clamp-2 flex-1">
                  {shop.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Section 3: Popular Products with Interactive Category Filter Bar */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#1A1F1A] tracking-tight">
              {t.popularProductsTitle}
            </h2>
            <p className="text-sm text-[#566056] mt-1">{t.popularProductsSub}</p>
          </div>
          <Link
            to="/catalog"
            className="text-sm font-semibold text-[#2E7D32] hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {t.heroCtaSecondary}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-6">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#2E7D32] text-white'
                : 'bg-white border border-[#E2E7E2] text-[#566056] hover:text-[#1A1F1A]'
            }`}
          >
            {t.allCategories}
          </button>
          {categories.slice(0, 7).map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === cat.slug
                  ? 'bg-[#2E7D32] text-white'
                  : 'bg-white border border-[#E2E7E2] text-[#566056] hover:text-[#1A1F1A]'
              }`}
            >
              {lang === 'te' ? cat.nameTe : cat.nameEn}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-xl border border-[#E2E7E2] h-80 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Section 4: Local Promise Strip */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-16">
        <div className="border-t border-[#E2E7E2] pt-12">
          <h2 className="text-xl font-bold text-[#1A1F1A] mb-8">{t.howItWorksTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <p className="text-xs font-mono text-[#2E7D32] mb-2">01</p>
              <h3 className="text-base font-semibold text-[#1A1F1A]">{t.step1Title}</h3>
              <p className="text-sm text-[#566056] mt-1.5 leading-relaxed">{t.step1Desc}</p>
            </div>
            <div>
              <p className="text-xs font-mono text-[#2E7D32] mb-2">02</p>
              <h3 className="text-base font-semibold text-[#1A1F1A]">{t.step2Title}</h3>
              <p className="text-sm text-[#566056] mt-1.5 leading-relaxed">{t.step2Desc}</p>
            </div>
            <div>
              <p className="text-xs font-mono text-[#2E7D32] mb-2">03</p>
              <h3 className="text-base font-semibold text-[#1A1F1A]">{t.step3Title}</h3>
              <p className="text-sm text-[#566056] mt-1.5 leading-relaxed">{t.step3Desc}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
