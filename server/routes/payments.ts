import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { Cart, Notification, Order, Payment } from '../models/index.ts';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';
import { env, hasRealRazorpayKeys } from '../config/env.ts';
import { AppError, asyncHandler, isValidObjectId } from '../utils/helpers.ts';

const router = Router();

const sandboxSigningSecret = crypto.randomBytes(32).toString('hex');

function getActiveHmacSecret(): string {
  return hasRealRazorpayKeys() ? env.razorpayKeySecret : sandboxSigningSecret;
}

function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

router.post(
  '/razorpay/create-order',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      orderIds: z.array(z.string().min(1)).min(1).max(10),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid order IDs.');

    for (const id of parsed.data.orderIds) {
      if (!isValidObjectId(id)) throw new AppError(400, 'Invalid order ID format.');
    }

    const orders = await Order.find({
      _id: { $in: parsed.data.orderIds },
      customerId: req.user!.id,
    });
    if (orders.length === 0) throw new AppError(404, 'Orders not found.');

    const amountPaise = orders.reduce((sum, o) => sum + o.totalPaise, 0);
    const receipt = orders.map((o) => o.orderNumber).join(',').slice(0, 40);

    if (hasRealRazorpayKeys()) {
      const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          payment_capture: 1,
        }),
      });
      if (!rzpRes.ok) {
        throw new AppError(502, 'Unable to initialize Razorpay payment order.');
      }
      const rzpData = (await rzpRes.json()) as { id: string; amount: number; currency: string };

      await Payment.updateMany(
        { orderId: { $in: orders.map((o) => o._id) } },
        {
          $set: {
            paymentGateway: 'razorpay',
            gatewayOrderId: rzpData.id,
          },
        }
      );

      res.json({
        mode: 'live',
        keyId: env.razorpayKeyId,
        razorpayOrderId: rzpData.id,
        amountPaise: rzpData.amount,
        currency: rzpData.currency,
        orderIds: orders.map((o) => o._id.toString()),
      });
      return;
    }

    // Test sandbox flow (runs exact same HMAC-SHA256 verification on server)
    const sandboxOrderId = `order_sgtest_${crypto.randomBytes(8).toString('hex')}`;
    await Payment.updateMany(
      { orderId: { $in: orders.map((o) => o._id) } },
      {
        $set: {
          paymentGateway: 'razorpay_sandbox',
          gatewayOrderId: sandboxOrderId,
        },
      }
    );

    res.json({
      mode: 'sandbox_test',
      keyId: 'rzp_test_sandbox',
      razorpayOrderId: sandboxOrderId,
      amountPaise,
      currency: 'INR',
      orderIds: orders.map((o) => o._id.toString()),
    });
  })
);

// Helper endpoint for sandbox test checkout modal to obtain a server-signed test payment receipt
router.post(
  '/razorpay/sandbox-complete',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (hasRealRazorpayKeys()) {
      throw new AppError(403, 'Sandbox helper is disabled when live Razorpay keys are configured.');
    }
    const schema = z.object({
      razorpayOrderId: z.string().min(4),
      outcome: z.enum(['success', 'failed']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid request.');

    const payment = await Payment.findOne({
      gatewayOrderId: parsed.data.razorpayOrderId,
      customerId: req.user!.id,
      paymentGateway: 'razorpay_sandbox',
    });
    if (!payment) throw new AppError(404, 'Sandbox payment order not found.');

    if (parsed.data.outcome === 'failed') {
      await Payment.updateMany(
        { gatewayOrderId: parsed.data.razorpayOrderId },
        { $set: { status: 'failed' } }
      );
      await Order.updateMany(
        { _id: payment.orderId, customerId: req.user!.id },
        { $set: { paymentStatus: 'failed' } }
      );
      res.status(200).json({ outcome: 'failed' });
      return;
    }

    const paymentId = `pay_sgtest_${crypto.randomBytes(8).toString('hex')}`;
    const signature = crypto
      .createHmac('sha256', getActiveHmacSecret())
      .update(`${parsed.data.razorpayOrderId}|${paymentId}`)
      .digest('hex');

    res.json({
      outcome: 'success',
      razorpayOrderId: parsed.data.razorpayOrderId,
      razorpayPaymentId: paymentId,
      razorpaySignature: signature,
    });
  })
);

router.post(
  '/razorpay/verify',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      orderIds: z.array(z.string().min(1)).min(1),
      razorpayOrderId: z.string().min(4),
      razorpayPaymentId: z.string().min(4),
      razorpaySignature: z.string().min(16),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid payment verification payload.');

    const expected = crypto
      .createHmac('sha256', getActiveHmacSecret())
      .update(`${parsed.data.razorpayOrderId}|${parsed.data.razorpayPaymentId}`)
      .digest('hex');

    if (!safeCompareHex(expected, parsed.data.razorpaySignature)) {
      throw new AppError(400, 'Payment signature verification failed.');
    }

    const payments = await Payment.find({
      gatewayOrderId: parsed.data.razorpayOrderId,
      customerId: req.user!.id,
    });
    if (payments.length === 0) throw new AppError(404, 'Payment record not found.');

    // Idempotency guard to prevent duplicate verification writes
    const alreadyPaid = payments.every((p) => p.status === 'paid');
    if (alreadyPaid) {
      res.json({ verified: true, duplicate: true });
      return;
    }

    const now = new Date();
    const orderObjectIds = payments.map((p) => p.orderId);

    await Payment.updateMany(
      { gatewayOrderId: parsed.data.razorpayOrderId, customerId: req.user!.id },
      {
        $set: {
          gatewayPaymentId: parsed.data.razorpayPaymentId,
          gatewaySignature: parsed.data.razorpaySignature,
          status: 'paid',
          verifiedAt: now,
        },
      }
    );

    await Order.updateMany(
      { _id: { $in: orderObjectIds }, customerId: req.user!.id },
      { $set: { paymentStatus: 'paid' } }
    );

    // Clear customer cart after confirmed online payment
    await Cart.findOneAndUpdate({ userId: req.user!.id }, { $set: { items: [] } });

    await Notification.create({
      userId: req.user!.id,
      titleEn: 'Payment verified successfully',
      titleTe: 'చెల్లింపు విజయవంతంగా ధృవీకరించబడింది',
      messageEn: `Online payment ${parsed.data.razorpayPaymentId} confirmed for your order.`,
      messageTe: `మీ ఆర్డర్ కోసం ఆన్‌లైన్ చెల్లింపు ${parsed.data.razorpayPaymentId} నిర్ధారించబడింది.`,
    });

    res.json({ verified: true, paymentId: parsed.data.razorpayPaymentId });
  })
);

router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    if (!env.razorpayWebhookSecret) {
      res.status(200).json({ received: true, note: 'Webhook secret not configured.' });
      return;
    }
    const sig = String(req.headers['x-razorpay-signature'] || '');
    const body = JSON.stringify(req.body);
    const expected = crypto.createHmac('sha256', env.razorpayWebhookSecret).update(body).digest('hex');
    if (!sig || !safeCompareHex(expected, sig)) {
      throw new AppError(400, 'Invalid webhook signature.');
    }
    res.json({ received: true });
  })
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid payment ID.');
    const payment = await Payment.findById(req.params.id).lean();
    if (!payment) throw new AppError(404, 'Payment not found.');
    if (req.user!.role !== 'super_admin' && payment.customerId.toString() !== req.user!.id) {
      throw new AppError(403, 'Access denied.');
    }
    res.json({ payment });
  })
);

export default router;
