import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Shield, Store, User } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useApp } from '../context/AppContext';
import type { UserProfile } from '../types';

export function AuthPage() {
  const { lang, t, loginWithToken, notify } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const nextPath = params.get('next') || '';

  const [mode, setMode] = useState<'login' | 'register' | 'claim'>('login');
  const [adminClaimed, setAdminClaimed] = useState(true);
  const [allowDemoMode, setAllowDemoMode] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'customer' | 'shop_owner'>('customer');
  const [shopName, setShopName] = useState('');
  const [shopArea, setShopArea] = useState('Hanamkonda');
  const [shopAddress, setShopAddress] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<{ adminClaimed: boolean; allowDemoMode: boolean }>('/auth/bootstrap-status')
      .then(({ data }) => {
        setAdminClaimed(data.adminClaimed);
        setAllowDemoMode(data.allowDemoMode);
      })
      .catch(() => {});
  }, []);

  const redirectAfterAuth = (role: UserProfile['role']) => {
    if (nextPath && nextPath.startsWith('/')) {
      navigate(nextPath);
      return;
    }
    if (role === 'super_admin') navigate('/admin');
    else if (role === 'shop_owner') navigate('/owner');
    else navigate('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      setSubmitting(true);
      if (mode === 'login') {
        const { data } = await api.post<{ token: string; user: UserProfile }>('/auth/login', {
          email,
          password,
        });
        await loginWithToken(data.token, data.user);
        notify(lang === 'te' ? 'స్వాగతం!' : `Welcome back, ${data.user.name}`);
        redirectAfterAuth(data.user.role);
      } else if (mode === 'register') {
        const { data } = await api.post<{ token: string; user: UserProfile }>('/auth/register', {
          name,
          email,
          phone,
          password,
          accountType,
          ...(accountType === 'shop_owner' ? { shopName, shopArea, shopAddress } : {}),
        });
        await loginWithToken(data.token, data.user);
        notify(
          lang === 'te'
            ? 'మీ ఖాతా సృష్టించబడింది!'
            : accountType === 'shop_owner'
              ? 'Shop owner account created. Shop awaiting admin approval.'
              : 'Account created successfully.'
        );
        redirectAfterAuth(data.user.role);
      } else {
        const { data } = await api.post<{ token: string; user: UserProfile }>('/auth/claim-admin', {
          name: name || 'Super Admin',
          email,
          password,
        });
        await loginWithToken(data.token, data.user);
        setAdminClaimed(true);
        notify('Super Admin account initialized and signed in.');
        redirectAfterAuth('super_admin');
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (role: 'customer' | 'shop_owner') => {
    setError('');
    try {
      setSubmitting(true);
      const { data } = await api.post<{ token: string; user: UserProfile }>('/auth/demo-login', {
        role,
      });
      await loginWithToken(data.token, data.user);
      notify(`Signed in as ${data.user.name}`);
      redirectAfterAuth(data.user.role);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white rounded-2xl border border-[#E2E7E2] p-7 sm:p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-[#1A1F1A]">{t.brand}</h1>
        <p className="text-sm text-[#566056] mt-1">
          {mode === 'login'
            ? lang === 'te'
              ? 'మీ ఖాతాలోకి సైన్ ఇన్ చేయండి.'
              : 'Sign in as a customer, shop owner, or administrator.'
            : mode === 'register'
              ? lang === 'te'
                ? 'కొత్త ఖాతాను సృష్టించండి.'
                : 'Create a customer or partner shop owner account.'
              : 'Set up the initial Super Admin password for this workspace.'}
        </p>

        <div className="mt-6 flex gap-1 p-1 bg-[#F3F5F3] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-white text-[#1A1F1A] shadow-sm' : 'text-[#566056]'
            }`}
          >
            {t.signIn}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-white text-[#1A1F1A] shadow-sm' : 'text-[#566056]'
            }`}
          >
            {t.register}
          </button>
          {!adminClaimed && (
            <button
              type="button"
              onClick={() => {
                setMode('claim');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'claim' ? 'bg-white text-[#1B5E20] shadow-sm' : 'text-[#566056]'
              }`}
            >
              Admin Setup
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {(mode === 'register' || mode === 'claim') && (
            <div>
              <label className="block text-xs font-medium text-[#566056] mb-1">{t.fullName}</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={mode === 'claim' ? 'Platform Administrator' : 'Your full name'}
                className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#566056] mb-1">Email</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.in"
              className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-medium text-[#566056] mb-1">{t.phone}</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98480 00000"
                className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#566056] mb-1">Password</label>
            <input
              required
              type="password"
              minLength={mode === 'claim' ? 8 : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'claim' ? 'At least 8 characters' : 'At least 6 characters'}
              className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
            />
          </div>

          {mode === 'register' && (
            <>
              <div className="pt-1">
                <label className="block text-xs font-medium text-[#566056] mb-2">Account type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountType('customer')}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      accountType === 'customer'
                        ? 'border-[#2E7D32] bg-[#E8F5E9] text-[#1B5E20]'
                        : 'border-[#E2E7E2] text-[#566056]'
                    }`}
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountType('shop_owner')}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                      accountType === 'shop_owner'
                        ? 'border-[#2E7D32] bg-[#E8F5E9] text-[#1B5E20]'
                        : 'border-[#E2E7E2] text-[#566056]'
                    }`}
                  >
                    Shop Owner
                  </button>
                </div>
              </div>

              {accountType === 'shop_owner' && (
                <div className="space-y-3 pt-2 border-t border-[#EFF2EF]">
                  <input
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Shop name (e.g. Kakatiya Mart)"
                    className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      required
                      value={shopArea}
                      onChange={(e) => setShopArea(e.target.value)}
                      placeholder="Area (Hanamkonda)"
                      className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                    />
                    <input
                      required
                      value={shopAddress}
                      onChange={(e) => setShopAddress(e.target.value)}
                      placeholder="Street address"
                      className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {error && <p className="text-xs text-[#B91C1C] font-medium">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? t.signIn
                : mode === 'register'
                  ? t.register
                  : 'Create Super Admin'}
          </button>
        </form>

        {allowDemoMode && (
          <div className="mt-7 pt-6 border-t border-[#EFF2EF]">
            <p className="text-xs font-medium text-[#566056] mb-3">Quick preview access</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemo('customer')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-[#D4DDD4] text-xs font-semibold text-[#1A1F1A] hover:bg-[#F8FAF8] cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-[#2E7D32]" />
                Demo Customer
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemo('shop_owner')}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-[#D4DDD4] text-xs font-semibold text-[#1A1F1A] hover:bg-[#F8FAF8] cursor-pointer"
              >
                <Store className="w-3.5 h-3.5 text-[#2E7D32]" />
                Shop Owner (Fresh Mart)
              </button>
            </div>
            {!adminClaimed && (
              <button
                type="button"
                onClick={() => setMode('claim')}
                className="mt-2.5 w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#E8F5E9] text-xs font-semibold text-[#1B5E20] hover:bg-[#D5EBD7] cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" />
                Claim first-run Super Admin account
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
