import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  FileText,
  LayoutDashboard,
  Settings,
  ShoppingBag,
  Store,
  Tag,
  Users,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useApp } from '../context/AppContext';
import {
  formatINR,
  type CategoryItem,
  type OrderRecord,
  type PlatformSettings,
  type ShopItem,
  type UserProfile,
} from '../types';

type Tab = 'overview' | 'shops' | 'users' | 'orders' | 'categories' | 'settings' | 'audit';

interface AdminStats {
  totalCustomers: number;
  totalShopOwners: number;
  totalShops: number;
  pendingShops: number;
  totalProducts: number;
  totalOrders: number;
  totalRevenuePaise: number;
}

interface AuditEntry {
  _id: string;
  actorEmail: string;
  action: string;
  entityType: string;
  details: string;
  createdAt: string;
}

export function SuperAdminDashboard() {
  const { user, notify, refreshCatalogMeta } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [shops, setShops] = useState<ShopItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [daily, setDaily] = useState<Array<{ label: string; revenue: number }>>([]);
  const [settingsForm, setSettingsForm] = useState<PlatformSettings | null>(null);
  const [newCatEn, setNewCatEn] = useState('');
  const [newCatTe, setNewCatTe] = useState('');

  const isAdmin = user?.role === 'super_admin';

  const loadAll = async () => {
    if (!isAdmin) return;
    try {
      const [dashRes, shopsRes, usersRes, ordersRes, catRes, auditRes, dayRes] = await Promise.all([
        api.get<{ stats: AdminStats; settings: PlatformSettings }>('/admin/dashboard'),
        api.get<{ shops: ShopItem[] }>('/admin/shops'),
        api.get<{ users: UserProfile[] }>('/admin/users'),
        api.get<{ orders: OrderRecord[] }>('/admin/orders'),
        api.get<{ categories: CategoryItem[] }>('/products/categories'),
        api.get<{ logs: AuditEntry[] }>('/admin/audit-logs'),
        api.get<{ series: Array<{ label: string; revenue: number }> }>('/reports/daily'),
      ]);
      setStats(dashRes.data.stats);
      setSettingsForm(dashRes.data.settings);
      setShops(shopsRes.data.shops || []);
      setUsers(usersRes.data.users || []);
      setOrders(ordersRes.data.orders || []);
      setCategories(catRes.data.categories || []);
      setAuditLogs(auditRes.data.logs || []);
      setDaily(dayRes.data.series || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#1A1F1A]">Super Admin Dashboard</h1>
        <p className="text-sm text-[#566056] mt-2">
          Sign in with your Super Admin credentials (or complete the first-run Admin Setup on the Sign In page).
        </p>
        <Link
          to="/auth?next=/admin"
          className="inline-block mt-6 px-6 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const updateShopStatus = async (id: string, status: ShopItem['status']) => {
    try {
      await api.patch(`/admin/shops/${id}/status`, { status });
      notify(`Shop marked ${status}.`);
      await loadAll();
      await refreshCatalogMeta();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const updateUserStatus = async (id: string, status: 'active' | 'suspended') => {
    try {
      await api.patch(`/admin/users/${id}/status`, { status });
      notify(`User ${status}.`);
      await loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    try {
      await api.put('/admin/settings', {
        appName: settingsForm.appName,
        cityLabel: settingsForm.cityLabel,
        deliveryChargePaise: Number(settingsForm.deliveryChargePaise),
        freeDeliveryThresholdPaise: Number(settingsForm.freeDeliveryThresholdPaise),
        minOrderPaise: Number(settingsForm.minOrderPaise),
        commissionPercent: Number(settingsForm.commissionPercent || 8),
        supportEmail: settingsForm.supportEmail,
        supportPhone: settingsForm.supportPhone,
      });
      notify('Platform settings saved.');
      await refreshCatalogMeta();
      await loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', { nameEn: newCatEn, nameTe: newCatTe });
      setNewCatEn('');
      setNewCatTe('');
      notify('Category added.');
      await loadAll();
      await refreshCatalogMeta();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <aside className="lg:col-span-3 xl:col-span-2 bg-white rounded-xl border border-[#E2E7E2] p-4 lg:sticky lg:top-24">
        <div className="pb-4 mb-4 border-b border-[#EFF2EF]">
          <p className="text-sm font-bold text-[#1A1F1A]">Super Admin</p>
          <p className="text-xs text-[#566056] truncate mt-0.5">{user.email}</p>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto">
          {[
            { id: 'overview' as Tab, label: 'Overview', Icon: LayoutDashboard },
            { id: 'shops' as Tab, label: `Shops (${shops.length})`, Icon: Store },
            { id: 'users' as Tab, label: `Users (${users.length})`, Icon: Users },
            { id: 'orders' as Tab, label: `Orders (${orders.length})`, Icon: ShoppingBag },
            { id: 'categories' as Tab, label: 'Categories', Icon: Tag },
            { id: 'settings' as Tab, label: 'Settings', Icon: Settings },
            { id: 'audit' as Tab, label: 'Audit Logs', Icon: FileText },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'bg-[#E8F5E9] text-[#1B5E20]'
                  : 'text-[#566056] hover:bg-[#F8FAF8] hover:text-[#1A1F1A]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <div className="lg:col-span-9 xl:col-span-10 space-y-6 min-w-0">
        <div>
          <p className="text-xs text-[#566056]">Platform Administration / {tab}</p>
          <h1 className="text-2xl font-bold text-[#1A1F1A] mt-0.5 capitalize">{tab}</h1>
        </div>

        {tab === 'overview' && stats && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Platform Revenue', value: formatINR(stats.totalRevenuePaise) },
                { label: 'Total Orders', value: String(stats.totalOrders) },
                { label: 'Shops / Pending', value: `${stats.totalShops} / ${stats.pendingShops}` },
                { label: 'Customers / Products', value: `${stats.totalCustomers} / ${stats.totalProducts}` },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white rounded-xl border border-[#E2E7E2] p-5">
                  <p className="text-xs text-[#566056]">{kpi.label}</p>
                  <p className="text-2xl font-bold text-[#1A1F1A] mt-1 tabular-nums">{kpi.value}</p>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-[#E2E7E2] p-6">
              <h2 className="text-base font-semibold text-[#1A1F1A] mb-4">Platform 7-Day Revenue (INR)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={daily}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8ECE8" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#566056' }} />
                    <YAxis tick={{ fontSize: 12, fill: '#566056' }} />
                    <Tooltip formatter={(v) => [`₹${Number(v ?? 0).toLocaleString('en-IN')}`, 'Revenue']} />
                    <Bar dataKey="revenue" fill="#1B5E20" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}

        {tab === 'shops' && (
          <div className="bg-white rounded-xl border border-[#E2E7E2] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8FAF8] text-xs text-[#566056]">
                  <tr>
                    <th className="text-left px-6 py-3 font-medium">Shop</th>
                    <th className="text-left px-4 py-3 font-medium">Area</th>
                    <th className="text-left px-4 py-3 font-medium">Owner</th>
                    <th className="text-right px-4 py-3 font-medium">Products</th>
                    <th className="text-left px-6 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF2EF]">
                  {shops.map((s) => {
                    const owner = typeof s.ownerId === 'object' ? s.ownerId : null;
                    return (
                      <tr key={s._id} className="hover:bg-[#FAFBF9]">
                        <td className="px-6 py-3 font-medium text-[#1A1F1A]">{s.shopName}</td>
                        <td className="px-4 py-3 text-[#566056]">{s.area}</td>
                        <td className="px-4 py-3 text-xs text-[#566056]">{owner?.name || '—'}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{s.productCount ?? 0}</td>
                        <td className="px-6 py-3">
                          <select
                            value={s.status}
                            onChange={(e) => updateShopStatus(s._id, e.target.value as ShopItem['status'])}
                            className="h-9 px-2.5 rounded-lg border border-[#D4DDD4] text-xs bg-white"
                          >
                            <option value="pending">Pending approval</option>
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="bg-white rounded-xl border border-[#E2E7E2] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8FAF8] text-xs text-[#566056]">
                  <tr>
                    <th className="text-left px-6 py-3 font-medium">Name</th>
                    <th className="text-left px-4 py-3 font-medium">Email</th>
                    <th className="text-left px-4 py-3 font-medium">Role</th>
                    <th className="text-left px-6 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF2EF]">
                  {users.map((u) => {
                    const uid = (u as unknown as { _id?: string })._id || u.id;
                    return (
                      <tr key={uid} className="hover:bg-[#FAFBF9]">
                        <td className="px-6 py-3 font-medium text-[#1A1F1A]">{u.name}</td>
                        <td className="px-4 py-3 text-[#566056]">{u.email}</td>
                        <td className="px-4 py-3 text-xs text-[#566056]">{u.role}</td>
                        <td className="px-6 py-3">
                          <select
                            value={u.status || 'active'}
                            disabled={uid === user.id}
                            onChange={(e) => updateUserStatus(uid, e.target.value as 'active' | 'suspended')}
                            className="h-9 px-2.5 rounded-lg border border-[#D4DDD4] text-xs bg-white disabled:opacity-50"
                          >
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'orders' && (
          <div className="bg-white rounded-xl border border-[#E2E7E2] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#F8FAF8] text-xs text-[#566056]">
                  <tr>
                    <th className="text-left px-6 py-3 font-medium">Order</th>
                    <th className="text-left px-4 py-3 font-medium">Shop</th>
                    <th className="text-left px-4 py-3 font-medium">Payment</th>
                    <th className="text-left px-4 py-3 font-medium">Status</th>
                    <th className="text-right px-6 py-3 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFF2EF]">
                  {orders.map((o) => {
                    const shop = typeof o.shopId === 'object' ? o.shopId : null;
                    return (
                      <tr key={o._id} className="hover:bg-[#FAFBF9]">
                        <td className="px-6 py-3 font-mono text-xs font-semibold">{o.orderNumber}</td>
                        <td className="px-4 py-3 text-[#566056]">{shop?.shopName || ''}</td>
                        <td className="px-4 py-3 text-xs text-[#566056]">
                          {o.paymentMethod.replace(/_/g, ' ')} · {o.paymentStatus}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">{o.orderStatus.replace(/_/g, ' ')}</td>
                        <td className="px-6 py-3 text-right font-semibold tabular-nums">
                          {formatINR(o.totalPaise)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'categories' && (
          <div className="bg-white rounded-xl border border-[#E2E7E2] p-6 space-y-6">
            <form onSubmit={addCategory} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                required
                value={newCatEn}
                onChange={(e) => setNewCatEn(e.target.value)}
                placeholder="Category name (English)"
                className="h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
              />
              <input
                required
                value={newCatTe}
                onChange={(e) => setNewCatTe(e.target.value)}
                placeholder="Category name (Telugu)"
                className="h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
              />
              <button type="submit" className="h-10 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold cursor-pointer">
                Add category
              </button>
            </form>
            <div className="divide-y divide-[#EFF2EF]">
              {categories.map((c) => (
                <div key={c._id} className="py-3 flex justify-between text-sm">
                  <span className="font-medium text-[#1A1F1A]">{c.nameEn}</span>
                  <span className="text-[#566056]">{c.nameTe}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'settings' && settingsForm && (
          <form onSubmit={saveSettings} className="bg-white rounded-xl border border-[#E2E7E2] p-6 space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#566056] mb-1">App Name</label>
                <input
                  value={settingsForm.appName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, appName: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#566056] mb-1">City Label</label>
                <input
                  value={settingsForm.cityLabel}
                  onChange={(e) => setSettingsForm({ ...settingsForm, cityLabel: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#566056] mb-1">Delivery Fee (paise)</label>
                <input
                  type="number"
                  value={settingsForm.deliveryChargePaise}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, deliveryChargePaise: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#566056] mb-1">Free Delivery Threshold (paise)</label>
                <input
                  type="number"
                  value={settingsForm.freeDeliveryThresholdPaise}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      freeDeliveryThresholdPaise: Number(e.target.value),
                    })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#566056] mb-1">Commission (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={settingsForm.commissionPercent ?? 8}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, commissionPercent: Number(e.target.value) })
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-[#566056] mb-1">Support Phone</label>
                <input
                  value={settingsForm.supportPhone}
                  onChange={(e) => setSettingsForm({ ...settingsForm, supportPhone: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                />
              </div>
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold cursor-pointer">
              Save platform settings
            </button>
          </form>
        )}

        {tab === 'audit' && (
          <div className="bg-white rounded-xl border border-[#E2E7E2] divide-y divide-[#EFF2EF]">
            {auditLogs.length === 0 ? (
              <p className="p-6 text-sm text-[#566056]">No audit events recorded yet.</p>
            ) : (
              auditLogs.map((log) => (
                <div key={log._id} className="px-6 py-3 flex flex-wrap justify-between gap-2 text-sm">
                  <div>
                    <p className="font-medium text-[#1A1F1A]">{log.action.replace(/_/g, ' ')}</p>
                    <p className="text-xs text-[#566056]">{log.details} · {log.actorEmail}</p>
                  </div>
                  <span className="text-xs text-[#7D877D] tabular-nums">
                    {new Date(log.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
