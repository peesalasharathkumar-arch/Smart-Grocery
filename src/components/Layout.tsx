import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CartDrawer } from './CartDrawer';

export function Layout({ children }: { children: React.ReactNode }) {
  const { lang, setLang, t, user, cartCount, setCartOpen, settings } = useApp();
  const [promoVisible, setPromoVisible] = useState(true);
  const location = useLocation();

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const dashboardPath =
    user?.role === 'super_admin'
      ? '/admin'
      : user?.role === 'shop_owner'
        ? '/owner'
        : '/profile';

  const dashboardLabel =
    user?.role === 'super_admin' || user?.role === 'shop_owner' ? t.navPartner : t.navAccount;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAF8] text-[#1A1F1A]">
      {promoVisible && (
        <div className="bg-[#1B5E20] text-white text-xs h-9 px-4 flex items-center justify-between gap-4">
          <p className="truncate font-medium mx-auto">{t.promoLine}</p>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'te' : 'en')}
              className="font-semibold underline-offset-2 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'en' ? 'తెలుగు' : 'English'}
            </button>
            <button
              type="button"
              onClick={() => setPromoVisible(false)}
              aria-label="Dismiss announcement"
              className="opacity-80 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E7E2]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-[#1B5E20] whitespace-nowrap shrink-0 font-display"
          >
            {t.brand}
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#566056]">
            <Link
              to="/shops"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1A1F1A] ${
                isActive('/shops') ? 'text-[#1B5E20] font-semibold' : ''
              }`}
            >
              {t.navShops}
            </Link>
            <Link
              to="/catalog"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1A1F1A] ${
                isActive('/catalog') ? 'text-[#1B5E20] font-semibold' : ''
              }`}
            >
              {t.navCatalog}
            </Link>
            <Link
              to="/orders"
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1A1F1A] ${
                isActive('/orders') ? 'text-[#1B5E20] font-semibold' : ''
              }`}
            >
              {t.navOrders}
            </Link>
            {user ? (
              <Link
                to={dashboardPath}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1A1F1A] ${
                  isActive(dashboardPath) ? 'text-[#1B5E20] font-semibold' : ''
                }`}
              >
                {dashboardLabel}
              </Link>
            ) : (
              <Link
                to="/auth"
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1A1F1A] ${
                  isActive('/auth') ? 'text-[#1B5E20] font-semibold' : ''
                }`}
              >
                {t.signIn}
              </Link>
            )}
          </nav>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {t.navCart} ({cartCount})
            </span>
          </button>
        </div>
      </header>

      {/* Compact mobile navigation row */}
      <nav className="md:hidden bg-white border-b border-[#E2E7E2] px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto text-xs font-medium text-[#566056]">
        <Link to="/shops" className="whitespace-nowrap shrink-0 px-2 py-1 hover:text-[#1B5E20]">
          {t.navShops}
        </Link>
        <Link to="/catalog" className="whitespace-nowrap shrink-0 px-2 py-1 hover:text-[#1B5E20]">
          {t.navCatalog}
        </Link>
        <Link to="/orders" className="whitespace-nowrap shrink-0 px-2 py-1 hover:text-[#1B5E20]">
          {t.navOrders}
        </Link>
        <Link
          to={user ? dashboardPath : '/auth'}
          className="whitespace-nowrap shrink-0 px-2 py-1 hover:text-[#1B5E20]"
        >
          {user ? dashboardLabel : t.signIn}
        </Link>
        {!promoVisible && (
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'te' : 'en')}
            className="whitespace-nowrap shrink-0 px-2 py-1 text-[#2E7D32] font-semibold"
          >
            {lang === 'en' ? 'తెలుగు' : 'EN'}
          </button>
        )}
      </nav>

      <main className="flex-1">{children}</main>

      <footer className="bg-white border-t border-[#E2E7E2] mt-16">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <p className="text-base font-bold text-[#1B5E20] font-display">{t.brand}</p>
            <p className="mt-3 text-sm text-[#566056] leading-relaxed max-w-sm">{t.footerAbout}</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#1A1F1A] mb-3">{t.footerLinks}</p>
            <div className="flex flex-col gap-2 text-sm text-[#566056]">
              <Link to="/shops" className="hover:text-[#1B5E20] transition-colors w-fit">
                {t.navShops}
              </Link>
              <Link to="/catalog" className="hover:text-[#1B5E20] transition-colors w-fit">
                {t.navCatalog}
              </Link>
              <Link to="/orders" className="hover:text-[#1B5E20] transition-colors w-fit">
                {t.navOrders}
              </Link>
              <Link to="/auth" className="hover:text-[#1B5E20] transition-colors w-fit">
                {t.signIn} / {t.register}
              </Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#1A1F1A] mb-3">{t.footerContact}</p>
            <div className="space-y-1.5 text-sm text-[#566056]">
              <p>{settings.cityLabel}</p>
              <p>{settings.supportEmail}</p>
              <p className="tabular-nums">{settings.supportPhone}</p>
            </div>
            <div className="mt-4 flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`cursor-pointer ${lang === 'en' ? 'text-[#1B5E20] font-semibold underline' : 'text-[#566056]'}`}
              >
                English
              </button>
              <span aria-hidden="true" className="text-[#CBD2CB]">
                ·
              </span>
              <button
                type="button"
                onClick={() => setLang('te')}
                className={`cursor-pointer ${lang === 'te' ? 'text-[#1B5E20] font-semibold underline' : 'text-[#566056]'}`}
              >
                తెలుగు
              </button>
            </div>
          </div>
        </div>
        <div className="border-t border-[#EFF2EF] py-5 px-4 sm:px-6">
          <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6A756A]">
            <p>{t.footerRights}</p>
            <p>MERN Stack · MongoDB · Express · React · Node.js</p>
          </div>
        </div>
      </footer>

      <CartDrawer />
    </div>
  );
}
