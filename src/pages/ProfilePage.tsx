import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Trash2 } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useApp } from '../context/AppContext';
import type { AddressItem, NotificationItem } from '../types';

export function ProfilePage() {
  const { lang, t, user, logout, refreshUser, notify } = useApp();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('Hanamkonda, Warangal');
  const [addrPin, setAddrPin] = useState('506001');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone);
    api.get<{ addresses: AddressItem[] }>('/auth/addresses').then(({ data }) => {
      setAddresses(data.addresses || []);
    }).catch(() => {});
    api.get<{ notifications: NotificationItem[] }>('/notifications').then(({ data }) => {
      setNotifications(data.notifications || []);
    }).catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <p className="text-base font-semibold">{t.profileTitle}</p>
        <Link to="/auth?next=/profile" className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold">
          {t.signIn}
        </Link>
      </div>
    );
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', { name, phone });
      await refreshUser();
      notify('Profile updated.');
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const addAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post<{ address: AddressItem }>('/auth/addresses', {
        label: addrLabel,
        name: name || user.name,
        phone: phone || user.phone || '+91 90000 00000',
        line1: addrLine1,
        city: addrCity,
        pincode: addrPin,
      });
      setAddresses((prev) => [data.address, ...prev]);
      setAddrLine1('');
      notify('Address saved.');
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await api.delete(`/auth/addresses/${id}`);
      setAddresses((prev) => prev.filter((a) => a._id !== id));
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      notify('Password updated.');
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1A1F1A]">{t.profileTitle}</h1>
          <p className="text-sm text-[#566056] mt-1">
            {user.email} · {user.role.replace(/_/g, ' ')}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'shop_owner' && (
            <Link to="/owner" className="px-4 py-2 rounded-lg bg-[#E8F5E9] text-[#1B5E20] text-sm font-semibold">
              {t.ownerDashboard}
            </Link>
          )}
          {user.role === 'super_admin' && (
            <Link to="/admin" className="px-4 py-2 rounded-lg bg-[#E8F5E9] text-[#1B5E20] text-sm font-semibold">
              {t.adminDashboard}
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="px-4 py-2 rounded-lg border border-[#D4DDD4] text-sm font-medium text-[#566056] hover:bg-white flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {t.signOut}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Info */}
        <form onSubmit={saveProfile} className="bg-white rounded-xl border border-[#E2E7E2] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#1A1F1A]">{t.profileTitle}</h2>
          <div>
            <label className="block text-xs font-medium text-[#566056] mb-1">{t.fullName}</label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#566056] mb-1">{t.phone}</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums" />
          </div>
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold cursor-pointer">
            {t.saveChanges}
          </button>
        </form>

        {/* Change Password */}
        <form onSubmit={changePassword} className="bg-white rounded-xl border border-[#E2E7E2] p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#1A1F1A]">{t.securityTitle}</h2>
          <div>
            <label className="block text-xs font-medium text-[#566056] mb-1">Current password</label>
            <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#566056] mb-1">New password</label>
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm" />
          </div>
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#1A1F1A] text-white text-sm font-semibold cursor-pointer">
            {t.saveChanges}
          </button>
        </form>
      </div>

      {/* Saved Addresses */}
      <section className="bg-white rounded-xl border border-[#E2E7E2] p-6">
        <h2 className="text-base font-semibold text-[#1A1F1A] mb-4">{t.savedAddresses}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {addresses.map((addr) => (
            <div key={addr._id} className="p-4 rounded-xl border border-[#E2E7E2] flex items-start justify-between gap-3">
              <div className="text-sm">
                <p className="font-semibold text-[#1A1F1A]">{addr.label}</p>
                <p className="text-[#566056] mt-0.5">{addr.line1}</p>
                <p className="text-xs text-[#6A756A] mt-0.5 tabular-nums">
                  {addr.city} – {addr.pincode} · {addr.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => deleteAddress(addr._id)}
                className="text-[#7D877D] hover:text-[#B91C1C]"
                aria-label="Delete address"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={addAddress} className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-4 border-t border-[#EFF2EF]">
          <input value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} placeholder="Label (Home)" className="h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm" />
          <input required value={addrLine1} onChange={(e) => setAddrLine1(e.target.value)} placeholder="Street address" className="h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm sm:col-span-2" />
          <input required value={addrPin} onChange={(e) => setAddrPin(e.target.value)} placeholder="PIN code" className="h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums" />
          <input value={addrCity} onChange={(e) => setAddrCity(e.target.value)} placeholder="City" className="h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm sm:col-span-2" />
          <button type="submit" className="h-10 px-4 rounded-lg bg-[#E8F5E9] text-[#1B5E20] text-sm font-semibold cursor-pointer sm:col-span-2">
            {t.addAddress}
          </button>
        </form>
      </section>

      {/* Notifications */}
      <section className="bg-white rounded-xl border border-[#E2E7E2] p-6">
        <h2 className="text-base font-semibold text-[#1A1F1A] mb-4 flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#2E7D32]" />
          {t.notificationsTitle}
        </h2>
        {notifications.length === 0 ? (
          <p className="text-sm text-[#566056]">No notifications yet.</p>
        ) : (
          <div className="divide-y divide-[#EFF2EF]">
            {notifications.map((n) => (
              <div key={n._id} className="py-3 flex justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#1A1F1A]">
                    {lang === 'te' ? n.titleTe : n.titleEn}
                  </p>
                  <p className="text-xs text-[#566056] mt-0.5">
                    {lang === 'te' ? n.messageTe : n.messageEn}
                  </p>
                </div>
                <span className="text-xs text-[#7D877D] whitespace-nowrap shrink-0 tabular-nums">
                  {new Date(n.createdAt).toLocaleDateString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
