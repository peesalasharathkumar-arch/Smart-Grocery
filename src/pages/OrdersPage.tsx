import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Package, XCircle } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useApp } from '../context/AppContext';
import { getStatusLabel } from '../i18n/translations';
import { formatINR, type OrderRecord, type OrderStatus, type ShopItem } from '../types';

const DELIVERY_STEPS: OrderStatus[] = [
  'placed',
  'accepted',
  'preparing',
  'out_for_delivery',
  'delivered',
];
const PICKUP_STEPS: OrderStatus[] = ['placed', 'accepted', 'preparing', 'ready_for_pickup', 'delivered'];

export function OrdersPage() {
  const { lang, t, user, notify } = useApp();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadOrders = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const { data } = await api.get<{ orders: OrderRecord[] }>('/orders/my');
      const list = data.orders || [];
      setOrders(list);
      if (list[0] && !expandedId) setExpandedId(list[0]._id);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [user]);

  const handleCancel = async (orderId: string) => {
    try {
      await api.post(`/orders/${orderId}/cancel`);
      notify(lang === 'te' ? 'ఆర్డర్ రద్దు చేయబడింది' : 'Order cancelled.', 'info');
      await loadOrders();
    } catch (err) {
      notify(extractApiError(err), 'error');
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-20 text-center">
        <Package className="w-10 h-10 text-[#2E7D32] mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-[#1A1F1A]">{t.ordersTitle}</h1>
        <p className="text-sm text-[#566056] mt-2">
          {lang === 'te'
            ? 'మీ ఆర్డర్లు మరియు ట్రాకింగ్ చూడటానికి సైన్ ఇన్ చేయండి.'
            : 'Sign in to view your order history and track active deliveries.'}
        </p>
        <Link
          to="/auth?next=/orders"
          className="inline-block mt-6 px-6 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold"
        >
          {t.signIn}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-[#1A1F1A]">{t.ordersTitle}</h1>
        <p className="text-sm text-[#566056] mt-1">
          {lang === 'te' ? 'మీ అన్ని స్థానిక కిరాణా ఆర్డర్లు.' : 'Live status updates for all your local grocery orders.'}
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-[#E2E7E2] h-32 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E7E2] py-16 text-center px-6">
          <p className="text-base font-semibold text-[#1A1F1A]">{t.ordersEmpty}</p>
          <p className="text-sm text-[#566056] mt-1">{t.ordersEmptySub}</p>
          <Link
            to="/catalog"
            className="inline-block mt-5 px-5 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold"
          >
            {t.continueShopping}
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const shop = typeof order.shopId === 'object' ? (order.shopId as ShopItem) : null;
            const steps = order.fulfilmentType === 'pickup' ? PICKUP_STEPS : DELIVERY_STEPS;
            const activeIndex = steps.indexOf(order.orderStatus);
            const isExpanded = expandedId === order._id;
            const canCancel = ['placed', 'accepted'].includes(order.orderStatus);

            return (
              <article key={order._id} className="bg-white rounded-xl border border-[#E2E7E2] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : order._id)}
                  className="w-full px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-left hover:bg-[#FAFBF9] transition-colors cursor-pointer"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold text-[#1A1F1A]">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true" className="text-[#CBD2CB]">
                        ·
                      </span>
                      <span className="text-sm text-[#566056]">
                        {shop ? (lang === 'te' ? shop.shopNameTe || shop.shopName : shop.shopName) : ''}
                      </span>
                    </div>
                    <p className="text-xs text-[#6A756A] mt-1">
                      {new Date(order.createdAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      · {order.items.length} items · {order.fulfilmentType}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-base font-bold text-[#1A1F1A] tabular-nums">
                      {formatINR(order.totalPaise)}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        order.orderStatus === 'cancelled'
                          ? 'text-[#B91C1C]'
                          : order.orderStatus === 'delivered'
                            ? 'text-[#2E7D32]'
                            : 'text-[#B45309]'
                      }`}
                    >
                      {getStatusLabel(order.orderStatus, lang)} · {t.paymentStatus}: {order.paymentStatus}
                    </p>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-6 py-5 border-t border-[#EFF2EF] space-y-6">
                    {/* Timeline */}
                    <div>
                      <h3 className="text-xs font-semibold text-[#566056] mb-4">
                        {t.orderTimeline}
                      </h3>
                      {order.orderStatus === 'cancelled' ? (
                        <div className="flex items-center gap-2 text-sm text-[#B91C1C] font-medium">
                          <XCircle className="w-4 h-4" />
                          <span>{getStatusLabel('cancelled', lang)}</span>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          {steps.map((st, idx) => {
                            const done = activeIndex >= idx;
                            return (
                              <div key={st} className="flex flex-col gap-1.5">
                                <div className="flex items-center gap-2">
                                  <div
                                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs shrink-0 ${
                                      done
                                        ? 'bg-[#2E7D32] text-white'
                                        : 'bg-[#EFF2EF] text-[#7D877D]'
                                    }`}
                                  >
                                    {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                                  </div>
                                  {idx < steps.length - 1 && (
                                    <div
                                      className={`hidden sm:block h-0.5 flex-1 ${
                                        activeIndex > idx ? 'bg-[#2E7D32]' : 'bg-[#E2E7E2]'
                                      }`}
                                    />
                                  )}
                                </div>
                                <span
                                  className={`text-xs ${
                                    done ? 'text-[#1A1F1A] font-semibold' : 'text-[#7D877D]'
                                  }`}
                                >
                                  {getStatusLabel(st, lang)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Items */}
                    <div className="border-t border-[#EFF2EF] pt-4">
                      <div className="space-y-2">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between text-sm">
                            <span className="text-[#1A1F1A]">
                              {lang === 'te' ? item.nameTe : item.nameEn}{' '}
                              <span className="text-[#6A756A]">
                                ({item.quantity} × {item.unit})
                              </span>
                            </span>
                            <span className="font-medium tabular-nums">
                              {formatINR(item.lineTotalPaise)}
                            </span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 pt-3 border-t border-[#EFF2EF] flex flex-wrap items-center justify-between gap-4 text-xs text-[#566056]">
                        <div>
                          <p>
                            {order.shippingAddress.name} · {order.shippingAddress.phone}
                          </p>
                          <p>
                            {order.shippingAddress.line1}, {order.shippingAddress.city} –{' '}
                            {order.shippingAddress.pincode}
                          </p>
                        </div>
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => handleCancel(order._id)}
                            className="px-3.5 py-1.5 rounded-lg border border-[#DC2626]/30 text-[#B91C1C] font-semibold hover:bg-[#FEF2F2] cursor-pointer"
                          >
                            {t.cancelOrder}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
