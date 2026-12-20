import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, CreditCard, ShieldCheck, Store, Truck, X } from 'lucide-react';
import { api, extractApiError } from '../services/api';
import { useApp } from '../context/AppContext';
import { formatINR, type AddressItem, type OrderRecord } from '../types';

interface SandboxModalState {
  razorpayOrderId: string;
  amountPaise: number;
  orderIds: string[];
  orderNumbers: string[];
}

export function CheckoutPage() {
  const {
    lang,
    t,
    user,
    cartItems,
    subtotalPaise,
    settings,
    clearCart,
    notify,
  } = useApp();
  const navigate = useNavigate();

  const [fulfilmentType, setFulfilmentType] = useState<'delivery' | 'pickup'>('delivery');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod' | 'cash_at_store'>('cod');
  const [addresses, setAddresses] = useState<AddressItem[]>([]);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('Hanamkonda, Warangal');
  const [pincode, setPincode] = useState('506001');
  const [instructions, setInstructions] = useState('');

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountPaise: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sandboxModal, setSandboxModal] = useState<SandboxModalState | null>(null);
  const [completedOrders, setCompletedOrders] = useState<OrderRecord[] | null>(null);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setPhone(user.phone || '');
    api
      .get<{ addresses: AddressItem[] }>('/auth/addresses')
      .then(({ data }) => {
        const list = data.addresses || [];
        setAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def) {
          setName(def.name);
          setPhone(def.phone);
          setLine1(def.line1);
          setCity(def.city);
          setPincode(def.pincode);
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (fulfilmentType === 'pickup' && paymentMethod === 'cod') {
      setPaymentMethod('cash_at_store');
    } else if (fulfilmentType === 'delivery' && paymentMethod === 'cash_at_store') {
      setPaymentMethod('cod');
    }
  }, [fulfilmentType, paymentMethod]);

  const deliveryFeePaise =
    fulfilmentType === 'pickup' || subtotalPaise === 0 || subtotalPaise >= settings.freeDeliveryThresholdPaise
      ? 0
      : settings.deliveryChargePaise;
  const discountPaise = appliedCoupon?.discountPaise || 0;
  const finalTotalPaise = Math.max(0, subtotalPaise + deliveryFeePaise - discountPaise);

  const applyCoupon = async () => {
    setCouponMsg('');
    if (!couponCode.trim()) return;
    try {
      const { data } = await api.post<{
        coupon: { code: string; discountPaise: number; descriptionEn: string; descriptionTe: string };
      }>('/coupons/validate', {
        code: couponCode.trim(),
        subtotalPaise,
      });
      setAppliedCoupon({ code: data.coupon.code, discountPaise: data.coupon.discountPaise });
      setCouponMsg(lang === 'te' ? data.coupon.descriptionTe : data.coupon.descriptionEn);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponMsg(extractApiError(err));
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      navigate('/auth?next=/checkout');
      return;
    }
    if (cartItems.length === 0) {
      setError('Your cart is empty.');
      return;
    }

    try {
      setSubmitting(true);
      const { data } = await api.post<{ orders: OrderRecord[]; combinedTotalPaise: number }>('/orders', {
        items: cartItems.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        fulfilmentType,
        paymentMethod,
        couponCode: appliedCoupon?.code || '',
        shippingAddress: {
          name: name.trim(),
          phone: phone.trim(),
          line1: fulfilmentType === 'pickup' ? line1.trim() || 'Store pickup counter' : line1.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
        },
        instructions: instructions.trim(),
      });

      const created = data.orders || [];
      if (paymentMethod === 'razorpay') {
        const payRes = await api.post<{
          mode: 'live' | 'sandbox_test';
          keyId: string;
          razorpayOrderId: string;
          amountPaise: number;
          orderIds: string[];
        }>('/payments/razorpay/create-order', {
          orderIds: created.map((o) => o._id),
        });

        setSandboxModal({
          razorpayOrderId: payRes.data.razorpayOrderId,
          amountPaise: payRes.data.amountPaise,
          orderIds: payRes.data.orderIds,
          orderNumbers: created.map((o) => o.orderNumber),
        });
        setCompletedOrders(created);
        return;
      }

      await clearCart();
      setCompletedOrders(created);
      notify(lang === 'te' ? 'ఆర్డర్ విజయవంతంగా నమోదైంది!' : 'Order placed successfully!');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSandboxOutcome = async (outcome: 'success' | 'failed') => {
    if (!sandboxModal) return;
    try {
      setSubmitting(true);
      const completeRes = await api.post<{
        outcome: string;
        razorpayOrderId?: string;
        razorpayPaymentId?: string;
        razorpaySignature?: string;
      }>('/payments/razorpay/sandbox-complete', {
        razorpayOrderId: sandboxModal.razorpayOrderId,
        outcome,
      });

      if (completeRes.data.outcome === 'failed') {
        setSandboxModal(null);
        setError(
          lang === 'te'
            ? 'చెల్లింపు విఫలమైంది. దయచేసి మీ ఆర్డర్ల నుండి మళ్లీ ప్రయత్నించండి.'
            : 'Payment was cancelled or failed. You can view the order status in My Orders.'
        );
        return;
      }

      await api.post('/payments/razorpay/verify', {
        orderIds: sandboxModal.orderIds,
        razorpayOrderId: completeRes.data.razorpayOrderId,
        razorpayPaymentId: completeRes.data.razorpayPaymentId,
        razorpaySignature: completeRes.data.razorpaySignature,
      });

      await clearCart();
      setSandboxModal(null);
      setCompletedOrders((prev) =>
        prev ? prev.map((o) => ({ ...o, paymentStatus: 'paid' })) : prev
      );
      notify(
        lang === 'te'
          ? 'ఆన్‌లైన్ చెల్లింపు ధృవీకరించబడింది!'
          : 'Online payment verified & order confirmed!'
      );
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (completedOrders && !sandboxModal) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white rounded-2xl border border-[#E2E7E2] p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-[#E8F5E9] flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-7 h-7 text-[#2E7D32]" />
          </div>
          <h1 className="text-2xl font-bold text-[#1A1F1A]">
            {lang === 'te' ? 'మీ ఆర్డర్ నిర్ధారించబడింది' : 'Order confirmed'}
          </h1>
          <p className="text-sm text-[#566056] mt-2">
            {completedOrders.map((o) => o.orderNumber).join(', ')}
          </p>
          <div className="mt-6 text-left border-t border-[#EFF2EF] pt-5 space-y-3">
            {completedOrders.map((o) => (
              <div key={o._id} className="flex items-center justify-between text-sm">
                <span className="text-[#566056]">
                  {o.orderNumber} · {o.paymentMethod.replace(/_/g, ' ')} ({o.paymentStatus})
                </span>
                <span className="font-semibold text-[#1A1F1A] tabular-nums">
                  {formatINR(o.totalPaise)}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              to="/orders"
              className="px-5 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20]"
            >
              {t.ordersTitle}
            </Link>
            <Link
              to="/catalog"
              className="px-5 py-2.5 rounded-lg border border-[#D4DDD4] text-sm font-medium text-[#1A1F1A] hover:bg-[#F8FAF8]"
            >
              {t.continueShopping}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#1A1F1A]">{t.checkoutTitle}</h1>
        <p className="text-sm text-[#566056] mt-2">
          {lang === 'te'
            ? 'ఆర్డర్ పూర్తి చేయడానికి దయచేసి సైన్ ఇన్ చేయండి.'
            : 'Sign in or create an account to confirm your delivery address and place your order.'}
        </p>
        <Link
          to="/auth?next=/checkout"
          className="inline-block mt-6 px-6 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20]"
        >
          {t.signIn}
        </Link>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#1A1F1A]">{t.cartEmpty}</h1>
        <Link
          to="/catalog"
          className="inline-block mt-6 px-6 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold"
        >
          {t.continueShopping}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
      <h1 className="text-3xl font-bold text-[#1A1F1A] mb-8">{t.checkoutTitle}</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Fulfilment */}
          <section className="bg-white rounded-xl border border-[#E2E7E2] p-6">
            <h2 className="text-base font-semibold text-[#1A1F1A] mb-4">{t.fulfilmentMethod}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFulfilmentType('delivery')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  fulfilmentType === 'delivery'
                    ? 'border-[#2E7D32] bg-[#E8F5E9]/60'
                    : 'border-[#E2E7E2] hover:border-[#BFC9BF]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm text-[#1A1F1A]">
                  <Truck className="w-4 h-4 text-[#2E7D32]" />
                  {t.homeDelivery}
                </div>
                <p className="text-xs text-[#566056] mt-1">{t.homeDeliverySub}</p>
              </button>
              <button
                type="button"
                onClick={() => setFulfilmentType('pickup')}
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                  fulfilmentType === 'pickup'
                    ? 'border-[#2E7D32] bg-[#E8F5E9]/60'
                    : 'border-[#E2E7E2] hover:border-[#BFC9BF]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm text-[#1A1F1A]">
                  <Store className="w-4 h-4 text-[#2E7D32]" />
                  {t.storePickup}
                </div>
                <p className="text-xs text-[#566056] mt-1">{t.storePickupSub}</p>
              </button>
            </div>
          </section>

          {/* Address */}
          <section className="bg-white rounded-xl border border-[#E2E7E2] p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#1A1F1A]">{t.deliveryDetails}</h2>

            {addresses.length > 0 && fulfilmentType === 'delivery' && (
              <div className="flex flex-wrap gap-2">
                {addresses.map((addr) => (
                  <button
                    key={addr._id}
                    type="button"
                    onClick={() => {
                      setName(addr.name);
                      setPhone(addr.phone);
                      setLine1(addr.line1);
                      setCity(addr.city);
                      setPincode(addr.pincode);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#D4DDD4] text-xs font-medium text-[#1A1F1A] hover:border-[#2E7D32] cursor-pointer"
                  >
                    {addr.label}: {addr.line1.slice(0, 26)}...
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#566056] mb-1">{t.fullName}</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#566056] mb-1">{t.phone}</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                />
              </div>
            </div>

            {fulfilmentType === 'delivery' && (
              <div>
                <label className="block text-xs font-medium text-[#566056] mb-1">{t.streetAddress}</label>
                <input
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="H.No 2-4-118, Nakkalagutta Main Road"
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#566056] mb-1">{t.city}</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#566056] mb-1">{t.pincode}</label>
                <input
                  required
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#566056] mb-1">{t.instructions}</label>
              <input
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#D4DDD4] text-sm"
              />
            </div>
          </section>

          {/* Payment */}
          <section className="bg-white rounded-xl border border-[#E2E7E2] p-6">
            <h2 className="text-base font-semibold text-[#1A1F1A] mb-4">{t.paymentMethod}</h2>
            <div className="space-y-3">
              <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${paymentMethod === 'razorpay' ? 'border-[#2E7D32] bg-[#E8F5E9]/50' : 'border-[#E2E7E2]'}`}>
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="mt-1 accent-[#2E7D32]"
                />
                <div>
                  <p className="text-sm font-semibold text-[#1A1F1A] flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-[#2E7D32]" />
                    {t.payRazorpay}
                  </p>
                  <p className="text-xs text-[#566056] mt-0.5">{t.payRazorpaySub}</p>
                </div>
              </label>

              {fulfilmentType === 'delivery' ? (
                <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${paymentMethod === 'cod' ? 'border-[#2E7D32] bg-[#E8F5E9]/50' : 'border-[#E2E7E2]'}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 accent-[#2E7D32]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#1A1F1A]">{t.payCod}</p>
                    <p className="text-xs text-[#566056] mt-0.5">{t.payCodSub}</p>
                  </div>
                </label>
              ) : (
                <label className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${paymentMethod === 'cash_at_store' ? 'border-[#2E7D32] bg-[#E8F5E9]/50' : 'border-[#E2E7E2]'}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'cash_at_store'}
                    onChange={() => setPaymentMethod('cash_at_store')}
                    className="mt-1 accent-[#2E7D32]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#1A1F1A]">{t.payStore}</p>
                    <p className="text-xs text-[#566056] mt-0.5">{t.payStoreSub}</p>
                  </div>
                </label>
              )}
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5 bg-white rounded-xl border border-[#E2E7E2] p-6 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold text-[#1A1F1A] mb-4">{t.orderSummary}</h2>

          <div className="divide-y divide-[#EFF2EF] max-h-64 overflow-y-auto mb-4">
            {cartItems.map((entry) => (
              <div key={entry.productId} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="text-[#1A1F1A] font-medium truncate">
                    {lang === 'te' ? entry.product.nameTe : entry.product.nameEn}
                  </p>
                  <p className="text-xs text-[#566056] tabular-nums">
                    {entry.quantity} × {formatINR(entry.product.pricePaise)} · {entry.product.unit}
                  </p>
                </div>
                <span className="font-semibold text-[#1A1F1A] tabular-nums shrink-0">
                  {formatINR(entry.lineTotalPaise)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex gap-2 mb-2">
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder={t.couponPlaceholder}
              className="flex-1 h-9 px-3 rounded-lg border border-[#D4DDD4] text-xs font-mono"
            />
            <button
              type="button"
              onClick={applyCoupon}
              className="px-4 h-9 rounded-lg bg-[#E8F5E9] text-[#1B5E20] text-xs font-semibold cursor-pointer"
            >
              {t.apply}
            </button>
          </div>
          {couponMsg && (
            <p className={`text-xs mb-4 ${appliedCoupon ? 'text-[#2E7D32]' : 'text-[#B91C1C]'}`}>
              {couponMsg}
            </p>
          )}

          <div className="space-y-2 text-sm pt-3 border-t border-[#EFF2EF] tabular-nums">
            <div className="flex justify-between text-[#566056]">
              <span>{t.subtotal}</span>
              <span>{formatINR(subtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-[#566056]">
              <span>{t.deliveryFee}</span>
              <span>{deliveryFeePaise === 0 ? t.free : formatINR(deliveryFeePaise)}</span>
            </div>
            {discountPaise > 0 && (
              <div className="flex justify-between text-[#2E7D32]">
                <span>{t.discount} ({appliedCoupon?.code})</span>
                <span>−{formatINR(discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-bold text-[#1A1F1A] pt-2 border-t border-[#E2E7E2]">
              <span>{t.total}</span>
              <span>{formatINR(finalTotalPaise)}</span>
            </div>
          </div>

          {error && <p className="mt-4 text-xs text-[#B91C1C] font-medium">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-5 py-3 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting
              ? 'Processing...'
              : paymentMethod === 'razorpay'
                ? `${t.payAndConfirm} (${formatINR(finalTotalPaise)})`
                : `${t.placeOrder} (${formatINR(finalTotalPaise)})`}
          </button>

          <p className="mt-3 text-xs text-[#6A756A] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2E7D32]" />
            Server-verified totals & inventory check
          </p>
        </aside>
      </form>

      {/* Razorpay Sandbox Verification Modal */}
      {sandboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E2E7E2]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#1A1F1A]">Razorpay Test Checkout</h3>
              <button
                type="button"
                onClick={() => handleSandboxOutcome('failed')}
                className="p-1.5 rounded-lg hover:bg-[#F3F5F3]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#566056] mb-4">
              Test mode simulates UPI/Card payment and runs full server-side HMAC-SHA256 signature verification against MongoDB. Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to use live gateway checkout.
            </p>
            <div className="bg-[#F8FAF8] rounded-xl border border-[#E2E7E2] p-4 mb-5 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#566056]">Order(s)</span>
                <span className="font-mono text-xs">{sandboxModal.orderNumbers.join(', ')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#566056]">Gateway Ref</span>
                <span className="font-mono text-xs">{sandboxModal.razorpayOrderId}</span>
              </div>
              <div className="flex justify-between font-bold text-[#1A1F1A] pt-2 border-t border-[#E2E7E2] tabular-nums">
                <span>Payable</span>
                <span>{formatINR(sandboxModal.amountPaise)}</span>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSandboxOutcome('failed')}
                className="flex-1 py-2.5 rounded-lg border border-[#D4DDD4] text-sm font-medium text-[#566056] hover:bg-[#F8FAF8] cursor-pointer"
              >
                Simulate Failed
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSandboxOutcome('success')}
                className="flex-1 py-2.5 rounded-lg bg-[#2E7D32] text-white text-sm font-semibold hover:bg-[#1B5E20] cursor-pointer"
              >
                Confirm Test Payment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
