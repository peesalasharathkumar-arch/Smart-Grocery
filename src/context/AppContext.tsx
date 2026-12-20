import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, extractApiError, setAuthToken } from '../services/api';
import { translations } from '../i18n/translations';
import type {
  CartEntry,
  CategoryItem,
  Language,
  PlatformSettings,
  ProductItem,
  ShopItem,
  UserProfile,
} from '../types';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: (typeof translations)['en'] | (typeof translations)['te'];
  user: UserProfile | null;
  ownedShops: ShopItem[];
  authLoading: boolean;
  loginWithToken: (token: string, user: UserProfile) => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => void;
  categories: CategoryItem[];
  shops: ShopItem[];
  settings: PlatformSettings;
  refreshCatalogMeta: () => Promise<void>;
  cartItems: CartEntry[];
  cartCount: number;
  subtotalPaise: number;
  deliveryChargePaise: number;
  freeDeliveryThresholdPaise: number;
  totalPaise: number;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  addToCart: (product: ProductItem, quantity?: number) => Promise<void>;
  updateCartQuantity: (productId: string, quantity: number) => Promise<void>;
  removeFromCart: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshCart: () => Promise<void>;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  appName: 'Smart Grocery',
  cityLabel: 'Warangal, Telangana',
  deliveryChargePaise: 2500,
  freeDeliveryThresholdPaise: 49900,
  minOrderPaise: 10000,
  supportEmail: 'support@smartgrocery.in',
  supportPhone: '+91 870 245 8900',
  defaultLanguage: 'en',
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('sg_lang') : null;
    return saved === 'te' ? 'te' : 'en';
  });
  const [user, setUser] = useState<UserProfile | null>(null);
  const [ownedShops, setOwnedShops] = useState<ShopItem[]>([]);
  const [authLoading, setAuthLoading] = useState(false);

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [shops, setShops] = useState<ShopItem[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);

  const [cartItems, setCartItems] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    try {
      window.localStorage.setItem('sg_lang', next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshCatalogMeta = useCallback(async () => {
    try {
      const [catRes, shopRes, setRes] = await Promise.all([
        api.get<{ categories: CategoryItem[] }>('/products/categories'),
        api.get<{ shops: ShopItem[] }>('/shops'),
        api.get<{ settings: PlatformSettings }>('/settings/public'),
      ]);
      setCategories(catRes.data.categories || []);
      setShops(shopRes.data.shops || []);
      if (setRes.data.settings) setSettings(setRes.data.settings);
    } catch {
      // Keep UI usable while loading
    }
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get<{ items: CartEntry[] }>('/cart');
      setCartItems(data.items || []);
    } catch {
      // ignore
    }
  }, [user]);

  const refreshUser = useCallback(async () => {
    try {
      setAuthLoading(true);
      const { data } = await api.get<{ user: UserProfile; shops: ShopItem[] }>('/auth/me');
      setUser(data.user);
      setOwnedShops(data.shops || []);
    } catch {
      setAuthToken(null);
      setUser(null);
      setOwnedShops([]);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCatalogMeta();
  }, [refreshCatalogMeta]);

  const loginWithToken = useCallback(
    async (token: string, profile: UserProfile) => {
      setAuthToken(token);
      setUser(profile);

      // Sync any guest cart items into MongoDB cart
      const guestSnapshot = [...cartItems];
      if (guestSnapshot.length > 0) {
        for (const entry of guestSnapshot) {
          try {
            await api.post('/cart/items', { productId: entry.productId, quantity: entry.quantity });
          } catch {
            // Skip unavailable/out-of-stock guest items
          }
        }
      }

      try {
        const [meRes, cartRes] = await Promise.all([
          api.get<{ user: UserProfile; shops: ShopItem[] }>('/auth/me'),
          api.get<{ items: CartEntry[] }>('/cart'),
        ]);
        setUser(meRes.data.user);
        setOwnedShops(meRes.data.shops || []);
        setCartItems(cartRes.data.items || []);
      } catch {
        // Fallback to passed user
      }
    },
    [cartItems]
  );

  const logout = useCallback(() => {
    api.post('/auth/logout').catch(() => {});
    setAuthToken(null);
    setUser(null);
    setOwnedShops([]);
    setCartItems([]);
    notify(lang === 'te' ? 'లాగౌట్ విజయవంతమైంది' : 'Signed out successfully', 'info');
  }, [lang, notify]);

  const addToCart = useCallback(
    async (product: ProductItem, quantity = 1) => {
      if (product.stockQuantity <= 0) {
        notify(lang === 'te' ? 'స్టాక్ లేదు' : 'This item is out of stock.', 'error');
        return;
      }

      if (user) {
        try {
          const { data } = await api.post<{ items: CartEntry[] }>('/cart/items', {
            productId: product._id,
            quantity,
          });
          setCartItems(data.items || []);
          notify(
            lang === 'te'
              ? `${product.nameTe} కార్ట్‌లో చేర్చబడింది`
              : `Added ${product.nameEn} to cart`
          );
        } catch (err) {
          notify(extractApiError(err), 'error');
        }
        return;
      }

      // Guest in-memory cart before sign-in
      setCartItems((prev) => {
        const existing = prev.find((i) => i.productId === product._id);
        if (existing) {
          const nextQty = Math.min(product.stockQuantity, existing.quantity + quantity);
          if (nextQty === existing.quantity) {
            notify(`Only ${product.stockQuantity} in stock`, 'error');
            return prev;
          }
          return prev.map((i) =>
            i.productId === product._id
              ? { ...i, quantity: nextQty, lineTotalPaise: nextQty * product.pricePaise }
              : i
          );
        }
        const safeQty = Math.min(product.stockQuantity, quantity);
        return [
          ...prev,
          {
            productId: product._id,
            quantity: safeQty,
            lineTotalPaise: safeQty * product.pricePaise,
            product,
          },
        ];
      });
      notify(
        lang === 'te'
          ? `${product.nameTe} కార్ట్‌లో చేర్చబడింది`
          : `Added ${product.nameEn} to cart`
      );
    },
    [lang, notify, user]
  );

  const updateCartQuantity = useCallback(
    async (productId: string, quantity: number) => {
      if (user) {
        try {
          const { data } = await api.put<{ items: CartEntry[] }>(`/cart/items/${productId}`, {
            quantity,
          });
          setCartItems(data.items || []);
        } catch (err) {
          notify(extractApiError(err), 'error');
        }
        return;
      }

      setCartItems((prev) => {
        if (quantity <= 0) return prev.filter((i) => i.productId !== productId);
        return prev.map((i) => {
          if (i.productId !== productId) return i;
          const clamped = Math.min(quantity, i.product.stockQuantity);
          return { ...i, quantity: clamped, lineTotalPaise: clamped * i.product.pricePaise };
        });
      });
    },
    [notify, user]
  );

  const removeFromCart = useCallback(
    async (productId: string) => {
      if (user) {
        try {
          const { data } = await api.delete<{ items: CartEntry[] }>(`/cart/items/${productId}`);
          setCartItems(data.items || []);
        } catch (err) {
          notify(extractApiError(err), 'error');
        }
        return;
      }
      setCartItems((prev) => prev.filter((i) => i.productId !== productId));
    },
    [notify, user]
  );

  const clearCart = useCallback(async () => {
    if (user) {
      try {
        await api.delete('/cart');
      } catch {
        // ignore
      }
    }
    setCartItems([]);
  }, [user]);

  const subtotalPaise = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.lineTotalPaise, 0),
    [cartItems]
  );
  const cartCount = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.quantity, 0),
    [cartItems]
  );
  const freeDeliveryThresholdPaise = settings.freeDeliveryThresholdPaise || 49900;
  const deliveryChargePaise =
    subtotalPaise === 0 || subtotalPaise >= freeDeliveryThresholdPaise
      ? 0
      : settings.deliveryChargePaise || 2500;
  const totalPaise = subtotalPaise + deliveryChargePaise;

  const value: AppContextValue = {
    lang,
    setLang,
    t: translations[lang],
    user,
    ownedShops,
    authLoading,
    loginWithToken,
    refreshUser,
    logout,
    categories,
    shops,
    settings,
    refreshCatalogMeta,
    cartItems,
    cartCount,
    subtotalPaise,
    deliveryChargePaise,
    freeDeliveryThresholdPaise,
    totalPaise,
    cartOpen,
    setCartOpen,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    refreshCart,
    notify,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg text-sm font-medium shadow-lg transition-all max-w-sm ${
            toast.tone === 'error'
              ? 'bg-[#B91C1C] text-white'
              : toast.tone === 'info'
                ? 'bg-[#1A1F1A] text-white'
                : 'bg-[#1B5E20] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
