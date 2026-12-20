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
  BarChart3,
  Package,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useApp } from '../context/AppContext';
import { getStatusLabel } from '../i18n/translations';
import {
  formatINR,
  type CategoryItem,
  type OrderRecord,
  type OrderStatus,
  type ProductItem,
  type ShopItem,
} from '../types';

type Tab = 'overview' | 'products' | 'orders' | 'reports';

interface SummaryStats {
  totalProducts: number;
  lowStockProducts: number;
  totalOrders: number;
  pendingOrders: number;
  completedOrders: number;
  todaySalesPaise: number;
  totalRevenuePaise: number;
}

interface DailyPoint {
  date: string;
  label: string;
  revenue: number;
  orders: number;
}

interface TopProduct {
  _id: string;
  nameEn: string;
  nameTe: string;
  unit: string;
  stockQuantity: number;
  salesCount: number;
  revenueRupees: number;
}

export function ShopOwnerDashboard() {
  const { lang, user, categories, notify } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
  const [shops, setShops] = useState<ShopItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [summary, setSummary] = useState<SummaryStats | null>(null);
  const [daily, setDaily] = useState<DailyPoint[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [shopId, setShopId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameTe, setNameTe] = useState('');
  const [priceRupees, setPriceRupees] = useState('');
  const [mrpRupees, setMrpRupees] = useState('');
  const [unit, setUnit] = useState('1 kg');
  const [stockQuantity, setStockQuantity] = useState('25');

  const canAccess = user && (user.role === 'shop_owner' || user.role === 'super_admin');

  const loadAll = async () => {
    if (!canAccess) return;
    try {
      setLoading(true);
      const [shopRes, prodRes, ordRes, sumRes, dayRes, topRes] = await Promise.all([
        api.get<{ shops: ShopItem[] }>('/shops?mine=true'),
        api.get<{ products: ProductItem[] }>('/products?mine=true&limit=120'),
        api.get<{ orders: OrderRecord[] }>('/orders/shop'),
        api.get<SummaryStats>('/reports/summary'),
        api.get<{ series: DailyPoint[] }>('/reports/daily'),
        api.get<{ products: TopProduct[] }>('/reports/top-products'),
      ]);
      const myShops = shopRes.data.shops || [];
      setShops(myShops);
      if (myShops[0] && !shopId) setShopId(myShops[0]._id);
      if (categories[0] && !categoryId) setCategoryId(categories[0]._id);
      setProducts(prodRes.data.products || []);
      setOrders(ordRes.data.orders || []);
      setSummary(sumRes.data);
      setDaily(dayRes.data.series || []);
      setTopProducts(topRes.data.products || []);
    } catch (err) {
      notify(extractApiError(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [user]);

  if (!canAccess) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#1A1F1A]">Shop Owner Dashboard</h1>
        <p className="text-sm text-[#566056] mt-2">
          Sign in with a Shop Owner account (or use the Demo Shop Owner button on the sign-in page).
        </p>
        <Link
          to="/auth?next=/owner"
          className="inline-block mt-6 px-6 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const openNewProduct = () => {
    setEditingProductId(null);
    setNameEn('');
    setNameTe('');
    setPriceRupees('');
    setMrpRupees('');
    setUnit('1 kg');
    setStockQuantity('25');
    if (shops[0]) setShopId(shops[0]._id);
    if (categories[0]) setCategoryId(categories[0]._id);
    setFormOpen(true);
  };

  const openEditProduct = (p: ProductItem) => {
    setEditingProductId(p._id);
    setShopId(typeof p.shopId === 'object' ? p.shopId._id : p.shopId);
    setCategoryId(typeof p.categoryId === 'object' ? p.categoryId._id : p.categoryId);
    setNameEn(p.nameEn);
    setNameTe(p.nameTe);
    setPriceRupees(String(p.pricePaise / 100));
    setMrpRupees(String(p.mrpPaise / 100));
    setUnit(p.unit);
    setStockQuantity(String(p.stockQuantity));
    setFormOpen(true);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        shopId,
        categoryId,
        nameEn,
        nameTe,
        priceRupees: Number(priceRupees),
        mrpRupees: mrpRupees ? Number(mrpRupees) : Number(priceRupees),
        unit,
        stockQuantity: Number(stockQuantity),
      };
      if (editingProductId) {
        await api.put(`/products/${editingProductId}`, payload);
        notify('Product updated.');
      } else {
        await api.post('/products', payload);
        notify('Product added.');
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const deleteProduct = async (id: string) => {
    try {
      await api.delete(`/products/${id}`);
      notify('Product removed.', 'info');
      await loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  const updateOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { orderStatus: nextStatus });
      notify(`Order updated to ${getStatusLabel(nextStatus, lang)}`);
      await loadAll();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Sidebar */}
      <aside className="lg:col-span-3 xl:col-span-2 bg-white rounded-xl border border-[#E2E7E2] p-4 lg:sticky lg:top-24">
        <div className="pb-4 mb-4 border-b border-[#EFF2EF]">
          <p className="text-sm font-bold text-[#1A1F1A]">Shop Owner</p>
          <p className="text-xs text-[#566056] truncate mt-0.5">
            {shops.map((s) => s.shopName).join(', ') || user.name}
          </p>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto">
          {[
            { id: 'overview' as Tab, label: 'Overview', Icon: BarChart3 },
            { id: 'products' as Tab, label: `Products (${products.length})`, Icon: Package },
            { id: 'orders' as Tab, label: `Orders (${orders.length})`, Icon: ShoppingBag },
            { id: 'reports' as Tab, label: 'Sales Reports', Icon: BarChart3 },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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

      {/* Main Content */}
      <div className="lg:col-span-9 xl:col-span-10 space-y-6 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#566056]">Shop Owner Workspace / {tab}</p>
            <h1 className="text-2xl font-bold text-[#1A1F1A] mt-0.5">
              {tab === 'overview'
                ? 'Store Overview'
                : tab === 'products'
                  ? 'Product Inventory'
                  : tab === 'orders'
                    ? 'Order Fulfilment'
                    : 'Sales & Revenue Reports'}
            </h1>
          </div>
          {tab === 'products' && (
            <button
              type="button"
              onClick={openNewProduct}
              className="px-4 py-2 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20] flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add product
            </button>
          )}
        </div>

        {loading && !summary ? (
          <div className="h-64 bg-white rounded-xl border border-[#E2E7E2] animate-pulse" />
        ) : (
          <>
            {(tab === 'overview' || tab === 'reports') && summary && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Revenue', value: formatINR(summary.totalRevenuePaise) },
                    { label: "Today's Sales", value: formatINR(summary.todaySalesPaise) },
                    { label: 'Pending Orders', value: String(summary.pendingOrders) },
                    { label: 'Low Stock Items', value: String(summary.lowStockProducts) },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-white rounded-xl border border-[#E2E7E2] p-5">
                      <p className="text-xs text-[#566056]">{kpi.label}</p>
                      <p className="text-2xl font-bold text-[#1A1F1A] mt-1 tabular-nums">{kpi.value}</p>
                    </div>
                  ))}
                </div>

                <div className="bg-white rounded-xl border border-[#E2E7E2] p-6">
                  <h2 className="text-base font-semibold text-[#1A1F1A] mb-4">
                    7-Day Revenue (INR)
                  </h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={daily}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E8ECE8" />
                        <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#566056' }} />
                        <YAxis tick={{ fontSize: 12, fill: '#566056' }} />
                        <Tooltip
                          formatter={(val) => [`₹${Number(val ?? 0).toLocaleString('en-IN')}`, 'Revenue']}
                        />
                        <Bar dataKey="revenue" fill="#2E7D32" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-[#E2E7E2] overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#EFF2EF]">
                    <h2 className="text-base font-semibold text-[#1A1F1A]">Best-Selling Products</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8FAF8] text-xs text-[#566056]">
                        <tr>
                          <th className="text-left px-6 py-3 font-medium">Product</th>
                          <th className="text-left px-4 py-3 font-medium">Telugu Name</th>
                          <th className="text-right px-4 py-3 font-medium">Units Sold</th>
                          <th className="text-right px-4 py-3 font-medium">Stock</th>
                          <th className="text-right px-6 py-3 font-medium">Est. Revenue</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFF2EF]">
                        {topProducts.map((tp) => (
                          <tr key={tp._id} className="hover:bg-[#FAFBF9]">
                            <td className="px-6 py-3 font-medium text-[#1A1F1A]">{tp.nameEn}</td>
                            <td className="px-4 py-3 text-[#566056]">{tp.nameTe}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{tp.salesCount}</td>
                            <td
                              className={`px-4 py-3 text-right tabular-nums ${
                                tp.stockQuantity <= 10 ? 'text-[#B45309] font-semibold' : 'text-[#566056]'
                              }`}
                            >
                              {tp.stockQuantity}
                            </td>
                            <td className="px-6 py-3 text-right font-semibold tabular-nums">
                              ₹{tp.revenueRupees.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {tab === 'products' && (
              <>
                {formOpen && (
                  <form
                    onSubmit={saveProduct}
                    className="bg-white rounded-xl border border-[#E2E7E2] p-6 space-y-4"
                  >
                    <h2 className="text-base font-semibold text-[#1A1F1A]">
                      {editingProductId ? 'Edit product' : 'Add new product'}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs text-[#566056] mb-1">Shop</label>
                        <select
                          required
                          value={shopId}
                          onChange={(e) => setShopId(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm bg-white"
                        >
                          {shops.map((s) => (
                            <option key={s._id} value={s._id}>
                              {s.shopName}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[#566056] mb-1">Category</label>
                        <select
                          required
                          value={categoryId}
                          onChange={(e) => setCategoryId(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm bg-white"
                        >
                          {categories.map((c) => (
                            <option key={c._id} value={c._id}>
                              {c.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[#566056] mb-1">Unit</label>
                        <input
                          required
                          value={unit}
                          onChange={(e) => setUnit(e.target.value)}
                          placeholder="1 kg / 500 g / 1 L"
                          className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#566056] mb-1">Name (English)</label>
                        <input
                          required
                          value={nameEn}
                          onChange={(e) => setNameEn(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#566056] mb-1">Name (Telugu)</label>
                        <input
                          required
                          value={nameTe}
                          onChange={(e) => setNameTe(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-xs text-[#566056] mb-1">Price (₹)</label>
                          <input
                            required
                            type="number"
                            step="0.01"
                            min="1"
                            value={priceRupees}
                            onChange={(e) => setPriceRupees(e.target.value)}
                            className="w-full h-10 px-2 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[#566056] mb-1">MRP (₹)</label>
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            value={mrpRupees}
                            onChange={(e) => setMrpRupees(e.target.value)}
                            className="w-full h-10 px-2 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-[#566056] mb-1">Stock</label>
                          <input
                            required
                            type="number"
                            min="0"
                            value={stockQuantity}
                            onChange={(e) => setStockQuantity(e.target.value)}
                            className="w-full h-10 px-2 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold cursor-pointer"
                      >
                        Save product
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormOpen(false)}
                        className="px-5 py-2 rounded-lg border border-[#D4DDD4] text-sm text-[#566056] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="bg-white rounded-xl border border-[#E2E7E2] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-[#F8FAF8] text-xs text-[#566056]">
                        <tr>
                          <th className="text-left px-6 py-3 font-medium">Product</th>
                          <th className="text-left px-4 py-3 font-medium">Category</th>
                          <th className="text-left px-4 py-3 font-medium">Unit</th>
                          <th className="text-right px-4 py-3 font-medium">Price</th>
                          <th className="text-right px-4 py-3 font-medium">Stock</th>
                          <th className="text-right px-6 py-3 font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFF2EF]">
                        {products.map((p) => {
                          const cat = typeof p.categoryId === 'object' ? (p.categoryId as CategoryItem) : null;
                          return (
                            <tr key={p._id} className="hover:bg-[#FAFBF9]">
                              <td className="px-6 py-3">
                                <p className="font-medium text-[#1A1F1A]">{p.nameEn}</p>
                                <p className="text-xs text-[#6A756A]">{p.nameTe}</p>
                              </td>
                              <td className="px-4 py-3 text-[#566056]">{cat?.nameEn || ''}</td>
                              <td className="px-4 py-3 text-[#566056]">{p.unit}</td>
                              <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                {formatINR(p.pricePaise)}
                              </td>
                              <td
                                className={`px-4 py-3 text-right tabular-nums ${
                                  p.stockQuantity <= 10 ? 'text-[#B45309] font-semibold' : ''
                                }`}
                              >
                                {p.stockQuantity}
                              </td>
                              <td className="px-6 py-3 text-right">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openEditProduct(p)}
                                    className="p-1.5 rounded-lg hover:bg-[#E8F5E9] text-[#2E7D32] cursor-pointer"
                                    aria-label="Edit product"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteProduct(p._id)}
                                    className="p-1.5 rounded-lg hover:bg-[#FEF2F2] text-[#B91C1C] cursor-pointer"
                                    aria-label="Delete product"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {tab === 'orders' && (
              <div className="bg-white rounded-xl border border-[#E2E7E2] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F8FAF8] text-xs text-[#566056]">
                      <tr>
                        <th className="text-left px-6 py-3 font-medium">Order</th>
                        <th className="text-left px-4 py-3 font-medium">Customer</th>
                        <th className="text-left px-4 py-3 font-medium">Payment</th>
                        <th className="text-right px-4 py-3 font-medium">Total</th>
                        <th className="text-left px-6 py-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFF2EF]">
                      {orders.map((o) => {
                        const cust = typeof o.customerId === 'object' ? o.customerId : null;
                        return (
                          <tr key={o._id} className="hover:bg-[#FAFBF9]">
                            <td className="px-6 py-3">
                              <p className="font-mono text-xs font-semibold text-[#1A1F1A]">
                                {o.orderNumber}
                              </p>
                              <p className="text-xs text-[#6A756A]">
                                {o.items.length} items · {o.fulfilmentType}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#1A1F1A]">{cust?.name || o.shippingAddress.name}</p>
                              <p className="text-xs text-[#6A756A] tabular-nums">{o.shippingAddress.phone}</p>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#566056]">
                              {o.paymentMethod.replace(/_/g, ' ')} · {o.paymentStatus}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums">
                              {formatINR(o.totalPaise)}
                            </td>
                            <td className="px-6 py-3">
                              <select
                                value={o.orderStatus}
                                disabled={['delivered', 'cancelled'].includes(o.orderStatus)}
                                onChange={(e) => updateOrderStatus(o._id, e.target.value as OrderStatus)}
                                className="h-9 px-2.5 rounded-lg border border-[#D4DDD4] text-xs bg-white disabled:opacity-60"
                              >
                                <option value="placed">Order placed</option>
                                <option value="accepted">Order accepted</option>
                                <option value="preparing">Preparing order</option>
                                <option value="ready_for_pickup">Ready for pickup</option>
                                <option value="out_for_delivery">Out for delivery</option>
                                <option value="delivered">Delivered</option>
                                <option value="cancelled">Cancelled</option>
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
          </>
        )}
      </div>
    </div>
  );
}
