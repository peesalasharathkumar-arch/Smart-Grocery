import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { formatINR, type ShopItem } from '../types';
import { ImageWithFallback } from './ImageWithFallback';

export function CartDrawer() {
  const {
    lang,
    t,
    cartOpen,
    setCartOpen,
    cartItems,
    subtotalPaise,
    deliveryChargePaise,
    freeDeliveryThresholdPaise,
    totalPaise,
    updateCartQuantity,
    removeFromCart,
  } = useApp();
  const navigate = useNavigate();

  if (!cartOpen) return null;

  const remainingForFree = Math.max(0, freeDeliveryThresholdPaise - subtotalPaise);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={t.yourCart}>
      <button
        type="button"
        aria-label="Close cart"
        onClick={() => setCartOpen(false)}
        className="fixed inset-0 bg-black/35 transition-opacity"
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-[#E2E7E2] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-[#1A1F1A]">{t.yourCart}</h2>
            <span className="text-sm text-[#566056] tabular-nums">({cartItems.reduce((s, i) => s + i.quantity, 0)})</span>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
            className="p-2 rounded-lg text-[#566056] hover:bg-[#F3F5F3] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cartItems.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <div className="w-14 h-14 rounded-full bg-[#E8F5E9] flex items-center justify-center mb-4">
              <ShoppingBag className="w-6 h-6 text-[#2E7D32]" />
            </div>
            <p className="text-base font-semibold text-[#1A1F1A]">{t.cartEmpty}</p>
            <p className="text-sm text-[#566056] mt-1.5 max-w-xs">{t.cartEmptySub}</p>
            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('/catalog');
              }}
              className="mt-6 px-5 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20] transition-colors cursor-pointer"
            >
              {t.continueShopping}
            </button>
          </div>
        ) : (
          <>
            <div className="px-6 py-3 bg-[#E8F5E9] text-xs font-medium text-[#1B5E20]">
              {remainingForFree === 0
                ? t.freeDeliveryUnlocked
                : `${t.freeDeliveryPrefix} ${formatINR(remainingForFree)} ${t.freeDeliverySuffix}`}
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-[#EFF2EF]">
              {cartItems.map((entry) => {
                const p = entry.product;
                const shop = typeof p.shopId === 'object' ? (p.shopId as ShopItem) : null;
                const name = lang === 'te' ? p.nameTe : p.nameEn;
                return (
                  <div key={entry.productId} className="py-4 flex gap-4 items-start">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#F3F5F3] shrink-0">
                      <ImageWithFallback
                        src={p.imageUrl}
                        alt={name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#1A1F1A] truncate">{name}</p>
                      <p className="text-xs text-[#566056] mt-0.5 truncate">
                        {p.unit}
                        {shop ? ` · ${shop.shopName}` : ''}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="flex items-center border border-[#D7DDD7] rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(entry.productId, entry.quantity - 1)}
                            className="w-7 h-7 flex items-center justify-center text-[#1A1F1A] hover:bg-[#F3F5F3]"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold tabular-nums">
                            {entry.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={entry.quantity >= p.stockQuantity}
                            onClick={() => updateCartQuantity(entry.productId, entry.quantity + 1)}
                            className="w-7 h-7 flex items-center justify-center text-[#1A1F1A] hover:bg-[#F3F5F3] disabled:opacity-40"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-sm font-semibold text-[#1A1F1A] tabular-nums">
                            {formatINR(entry.lineTotalPaise)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeFromCart(entry.productId)}
                            aria-label={t.remove}
                            className="text-[#7D877D] hover:text-[#B91C1C] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[#E2E7E2] px-6 py-5 bg-[#FAFBF9] space-y-2.5">
              <div className="flex justify-between text-sm text-[#566056] tabular-nums">
                <span>{t.subtotal}</span>
                <span>{formatINR(subtotalPaise)}</span>
              </div>
              <div className="flex justify-between text-sm text-[#566056] tabular-nums">
                <span>{t.deliveryFee}</span>
                <span>{deliveryChargePaise === 0 ? t.free : formatINR(deliveryChargePaise)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#1A1F1A] pt-2 border-t border-[#E2E7E2] tabular-nums">
                <span>{t.total}</span>
                <span>{formatINR(totalPaise)}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/checkout');
                }}
                className="w-full mt-2 py-3 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20] transition-colors cursor-pointer"
              >
                {t.proceedCheckout}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
