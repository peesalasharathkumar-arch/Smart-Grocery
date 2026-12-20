import { Minus, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  discountPercent,
  formatINR,
  type CategoryItem,
  type ProductItem,
  type ShopItem,
} from '../types';
import { ImageWithFallback } from './ImageWithFallback';

interface ProductCardProps {
  product: ProductItem;
  showShopName?: boolean;
}

export function ProductCard({ product, showShopName = true }: ProductCardProps) {
  const { lang, t, cartItems, addToCart, updateCartQuantity } = useApp();
  const entry = cartItems.find((i) => i.productId === product._id);
  const category = typeof product.categoryId === 'object' ? (product.categoryId as CategoryItem) : null;
  const shop = typeof product.shopId === 'object' ? (product.shopId as ShopItem) : null;

  const primaryName = lang === 'te' ? product.nameTe : product.nameEn;
  const secondaryName = lang === 'te' ? product.nameEn : product.nameTe;
  const discount = discountPercent(product.pricePaise, product.mrpPaise);
  const outOfStock = product.stockQuantity <= 0;

  return (
    <article className="group bg-white rounded-xl border border-[#E2E7E2] overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="aspect-[4/3] w-full bg-[#F3F5F3] overflow-hidden shrink-0">
        <ImageWithFallback
          src={product.imageUrl}
          alt={primaryName}
          categorySlug={category?.slug}
          label={primaryName}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>

      <div className="p-4 flex flex-col flex-1 gap-2">
        <div className="flex items-center justify-between gap-2 text-xs text-[#566056]">
          <span className="truncate">
            {category ? (lang === 'te' ? category.nameTe : category.nameEn) : ''}
          </span>
          {discount > 0 && (
            <span className="text-[#2E7D32] font-semibold shrink-0 tabular-nums">
              {discount}% {t.off}
            </span>
          )}
        </div>

        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-[#1A1F1A] leading-snug line-clamp-1">
            {primaryName}
          </h3>
          <p className="text-xs text-[#6A756A] line-clamp-1 mt-0.5">{secondaryName}</p>
        </div>

        <div className="text-xs text-[#566056] flex items-center gap-1.5 flex-wrap">
          <span className="tabular-nums">{product.unit}</span>
          {showShopName && shop && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[14ch]">
                {lang === 'te' ? shop.shopNameTe || shop.shopName : shop.shopName}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className={outOfStock ? 'text-[#B91C1C]' : product.stockQuantity <= 10 ? 'text-[#B45309]' : 'text-[#566056]'}>
            {outOfStock
              ? t.outOfStock
              : product.stockQuantity <= 10
                ? t.lowStock
                : `${product.stockQuantity} ${t.inStock}`}
          </span>
        </div>

        <div className="mt-auto pt-3 flex items-center justify-between gap-3 border-t border-[#F0F3F0]">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-base font-bold text-[#1A1F1A]">
              {formatINR(product.pricePaise)}
            </span>
            {product.mrpPaise > product.pricePaise && (
              <span className="text-xs text-[#7D877D] line-through">
                {formatINR(product.mrpPaise)}
              </span>
            )}
          </div>

          {outOfStock ? (
            <button
              type="button"
              disabled
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F0F2F0] text-[#889288] cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {t.outOfStock}
            </button>
          ) : entry ? (
            <div className="flex items-center bg-[#E8F5E9] rounded-lg overflow-hidden shrink-0">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => updateCartQuantity(product._id, entry.quantity - 1)}
                className="w-8 h-8 flex items-center justify-center text-[#1B5E20] hover:bg-[#D5EBD7] transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-sm font-semibold text-[#1B5E20] tabular-nums min-w-[24px] text-center">
                {entry.quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={entry.quantity >= product.stockQuantity}
                onClick={() => updateCartQuantity(product._id, entry.quantity + 1)}
                className="w-8 h-8 flex items-center justify-center text-[#1B5E20] hover:bg-[#D5EBD7] disabled:opacity-40 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => addToCart(product, 1)}
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#2E7D32] text-white hover:bg-[#1B5E20] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.addToCart}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
