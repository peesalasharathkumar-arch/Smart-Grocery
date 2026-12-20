import { Router } from 'express';
import { z } from 'zod';
import {
  Cart,
  Coupon,
  Notification,
  Order,
  Payment,
  PlatformSetting,
  Product,
  Shop,
} from '../models/index.ts';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';
import {
  AppError,
  ORDER_STATUS_META,
  asyncHandler,
  generateOrderNumber,
  isValidObjectId,
} from '../utils/helpers.ts';

const router = Router();

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1).max(99),
      })
    )
    .min(1)
    .max(50),
  fulfilmentType: z.enum(['delivery', 'pickup']),
  paymentMethod: z.enum(['cod', 'cash_at_store', 'razorpay']),
  couponCode: z.string().trim().max(32).optional().default(''),
  shippingAddress: z.object({
    name: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(7).max(20),
    line1: z.string().trim().min(3).max(240),
    city: z.string().trim().min(2).max(80).default('Warangal'),
    pincode: z.string().trim().min(4).max(12),
  }),
  instructions: z.string().trim().max(300).optional().default(''),
});

const statusUpdateSchema = z.object({
  orderStatus: z.enum([
    'placed',
    'accepted',
    'preparing',
    'ready_for_pickup',
    'out_for_delivery',
    'delivered',
    'cancelled',
  ]),
});

// Create order(s) grouped by shop with server-side price, coupon, delivery & inventory validation
router.post(
  '/',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid checkout information.');
    }

    const { items: rawItems, fulfilmentType, paymentMethod, couponCode, shippingAddress, instructions } =
      parsed.data;

    if (fulfilmentType === 'pickup' && paymentMethod === 'cod') {
      // Allow gracefully by normalizing to cash_at_store
    }

    const settings = await PlatformSetting.findOne({ key: 'default' }).lean();
    const deliveryFee = settings?.deliveryChargePaise ?? 2500;
    const freeThreshold = settings?.freeDeliveryThresholdPaise ?? 49900;

    // Validate every product server-side
    const groupedByShop = new Map<
      string,
      Array<{
        productId: string;
        nameEn: string;
        nameTe: string;
        unit: string;
        pricePaise: number;
        quantity: number;
        lineTotalPaise: number;
      }>
    >();

    for (const entry of rawItems) {
      if (!isValidObjectId(entry.productId)) {
        throw new AppError(400, 'Invalid product in cart.');
      }
      const product = await Product.findOne({ _id: entry.productId, status: 'active' });
      if (!product) {
        throw new AppError(404, 'One of the products is no longer available.');
      }
      if (product.stockQuantity < entry.quantity) {
        throw new AppError(400, `Only ${product.stockQuantity} left in stock for ${product.nameEn}.`);
      }

      const shopKey = product.shopId.toString();
      const line = {
        productId: product._id.toString(),
        nameEn: product.nameEn,
        nameTe: product.nameTe,
        unit: product.unit,
        pricePaise: product.pricePaise,
        quantity: entry.quantity,
        lineTotalPaise: product.pricePaise * entry.quantity,
      };
      const list = groupedByShop.get(shopKey) || [];
      list.push(line);
      groupedByShop.set(shopKey, list);
    }

    const grandSubtotal = Array.from(groupedByShop.values())
      .flat()
      .reduce((sum, i) => sum + i.lineTotalPaise, 0);

    let totalDiscountPaise = 0;
    let appliedCoupon = '';
    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.toUpperCase(), active: true }).lean();
      if (!coupon) {
        throw new AppError(400, 'Coupon code is invalid or expired.');
      }
      if (grandSubtotal < coupon.minOrderPaise) {
        throw new AppError(
          400,
          `Minimum order value for ${coupon.code} is ₹${Math.round(coupon.minOrderPaise / 100)}.`
        );
      }
      totalDiscountPaise = Math.min(
        Math.round((grandSubtotal * coupon.discountPercent) / 100),
        coupon.maxDiscountPaise
      );
      appliedCoupon = coupon.code;
    }

    // Reserve inventory atomically with conditional $gte stock update
    const decremented: Array<{ productId: string; quantity: number }> = [];
    try {
      for (const entry of rawItems) {
        const resUpdate = await Product.findOneAndUpdate(
          { _id: entry.productId, stockQuantity: { $gte: entry.quantity } },
          { $inc: { stockQuantity: -entry.quantity, salesCount: entry.quantity } },
          { new: true }
        );
        if (!resUpdate) {
          throw new AppError(400, 'Insufficient stock for one or more items.');
        }
        decremented.push(entry);
      }
    } catch (err) {
      // Rollback any already decremented stock
      for (const d of decremented) {
        await Product.findByIdAndUpdate(d.productId, {
          $inc: { stockQuantity: d.quantity, salesCount: -d.quantity },
        });
      }
      throw err;
    }

    const createdOrders = [];
    const shopKeys = Array.from(groupedByShop.keys());
    let discountRemaining = totalDiscountPaise;

    for (let idx = 0; idx < shopKeys.length; idx++) {
      const shopId = shopKeys[idx];
      const shopItems = groupedByShop.get(shopId)!;
      const subtotalPaise = shopItems.reduce((sum, i) => sum + i.lineTotalPaise, 0);
      const deliveryChargePaise =
        fulfilmentType === 'pickup' || subtotalPaise >= freeThreshold ? 0 : deliveryFee;

      // Distribute coupon discount proportionally
      let shopDiscount = 0;
      if (totalDiscountPaise > 0 && grandSubtotal > 0) {
        shopDiscount =
          idx === shopKeys.length - 1
            ? discountRemaining
            : Math.min(discountRemaining, Math.round((totalDiscountPaise * subtotalPaise) / grandSubtotal));
        discountRemaining -= shopDiscount;
      }

      const totalPaise = Math.max(0, subtotalPaise + deliveryChargePaise - shopDiscount);
      const effectiveMethod = fulfilmentType === 'pickup' && paymentMethod === 'cod' ? 'cash_at_store' : paymentMethod;

      const order = await Order.create({
        orderNumber: generateOrderNumber(),
        customerId: req.user!.id,
        shopId,
        items: shopItems,
        subtotalPaise,
        deliveryChargePaise,
        discountPaise: shopDiscount,
        totalPaise,
        couponCode: appliedCoupon,
        fulfilmentType,
        paymentMethod: effectiveMethod,
        paymentStatus: 'pending',
        orderStatus: 'placed',
        shippingAddress,
        instructions,
        timeline: [
          {
            status: 'placed',
            noteEn: ORDER_STATUS_META.placed.noteEn,
            noteTe: ORDER_STATUS_META.placed.noteTe,
            at: new Date(),
          },
        ],
      });

      await Payment.create({
        orderId: order._id,
        customerId: req.user!.id,
        paymentGateway: effectiveMethod === 'razorpay' ? 'razorpay_sandbox' : effectiveMethod,
        amountPaise: totalPaise,
        status: 'pending',
      });

      await Notification.create({
        userId: req.user!.id,
        orderId: order._id,
        titleEn: `Order ${order.orderNumber} placed`,
        titleTe: `ఆర్డర్ ${order.orderNumber} నమోదైంది`,
        messageEn: `Total ₹${(totalPaise / 100).toFixed(2)}. ${ORDER_STATUS_META.placed.noteEn}`,
        messageTe: `మొత్తం ₹${(totalPaise / 100).toFixed(2)}. ${ORDER_STATUS_META.placed.noteTe}`,
      });

      createdOrders.push(order);
    }

    // Clear persistent cart for non-online or confirmed creation
    if (paymentMethod !== 'razorpay') {
      await Cart.findOneAndUpdate({ userId: req.user!.id }, { $set: { items: [] } });
    }

    const hydrated = await Order.find({ _id: { $in: createdOrders.map((o) => o._id) } })
      .populate('shopId', 'shopName shopNameTe slug area address phone deliveryMinutes')
      .lean();

    res.status(201).json({
      orders: hydrated,
      order: hydrated[0],
      combinedTotalPaise: hydrated.reduce((sum, o) => sum + o.totalPaise, 0),
    });
  })
);

router.get(
  '/my',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const orders = await Order.find({ customerId: req.user!.id })
      .populate('shopId', 'shopName shopNameTe slug area address phone deliveryMinutes')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ orders });
  })
);

router.get(
  '/shop',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (req.user!.role !== 'shop_owner' && req.user!.role !== 'super_admin') {
      throw new AppError(403, 'Shop owner access required.');
    }
    const filter: Record<string, unknown> = {};
    if (req.user!.role === 'shop_owner') {
      const shops = await Shop.find({ ownerId: req.user!.id }).select('_id').lean();
      filter.shopId = { $in: shops.map((s) => s._id) };
    }
    const orders = await Order.find(filter)
      .populate('shopId', 'shopName shopNameTe slug area')
      .populate('customerId', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ orders });
  })
);

router.get(
  '/:id',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid order ID.');
    const order = await Order.findById(req.params.id)
      .populate('shopId', 'shopName shopNameTe slug area address phone ownerId deliveryMinutes')
      .populate('customerId', 'name email phone')
      .lean();
    if (!order) throw new AppError(404, 'Order not found.');

    const shopOwnerId = (order.shopId as unknown as { ownerId?: { toString(): string } })?.ownerId?.toString();
    const customerId = (order.customerId as unknown as { _id?: { toString(): string } })?._id?.toString();

    if (
      req.user!.role !== 'super_admin' &&
      customerId !== req.user!.id &&
      shopOwnerId !== req.user!.id
    ) {
      throw new AppError(403, 'You cannot view this order.');
    }

    const payment = await Payment.findOne({ orderId: order._id }).sort({ createdAt: -1 }).lean();
    res.json({ order, payment });
  })
);

router.patch(
  '/:id/status',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid order ID.');
    const parsed = statusUpdateSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid order status.');

    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError(404, 'Order not found.');

    const shop = await Shop.findById(order.shopId);
    if (!shop) throw new AppError(404, 'Shop not found.');

    if (req.user!.role !== 'super_admin' && shop.ownerId.toString() !== req.user!.id) {
      throw new AppError(403, 'Only the shop owner or admin can update order status.');
    }

    const nextStatus = parsed.data.orderStatus;
    if (order.orderStatus === 'cancelled' || order.orderStatus === 'delivered') {
      throw new AppError(400, `Cannot change status of a ${order.orderStatus} order.`);
    }

    order.orderStatus = nextStatus;
    order.timeline.push({
      status: nextStatus,
      noteEn: ORDER_STATUS_META[nextStatus].noteEn,
      noteTe: ORDER_STATUS_META[nextStatus].noteTe,
      at: new Date(),
    });

    if (nextStatus === 'delivered' && order.paymentMethod !== 'razorpay') {
      order.paymentStatus = 'paid';
      await Payment.findOneAndUpdate(
        { orderId: order._id },
        { $set: { status: 'paid', verifiedAt: new Date() } }
      );
    }

    if (nextStatus === 'cancelled') {
      // Restore inventory
      for (const item of order.items) {
        await Product.findByIdAndUpdate(item.productId, {
          $inc: { stockQuantity: item.quantity, salesCount: -item.quantity },
        });
      }
      if (order.paymentStatus === 'paid') {
        order.paymentStatus = 'refunded';
        await Payment.findOneAndUpdate({ orderId: order._id }, { $set: { status: 'refunded' } });
      }
    }

    await order.save();

    await Notification.create({
      userId: order.customerId,
      orderId: order._id,
      titleEn: `Order ${order.orderNumber}: ${nextStatus.replace(/_/g, ' ')}`,
      titleTe: `ఆర్డర్ ${order.orderNumber} స్థితి అప్‌డేట్ అయింది`,
      messageEn: ORDER_STATUS_META[nextStatus].noteEn,
      messageTe: ORDER_STATUS_META[nextStatus].noteTe,
    });

    const populated = await Order.findById(order._id)
      .populate('shopId', 'shopName shopNameTe slug area')
      .populate('customerId', 'name email phone')
      .lean();

    res.json({ order: populated });
  })
);

router.post(
  '/:id/cancel',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid order ID.');
    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError(404, 'Order not found.');

    if (req.user!.role !== 'super_admin' && order.customerId.toString() !== req.user!.id) {
      throw new AppError(403, 'You can only cancel your own orders.');
    }
    if (!['placed', 'accepted'].includes(order.orderStatus)) {
      throw new AppError(400, 'This order can no longer be cancelled.');
    }

    order.orderStatus = 'cancelled';
    order.timeline.push({
      status: 'cancelled',
      noteEn: 'Order cancelled by customer.',
      noteTe: 'కస్టమర్ ద్వారా ఆర్డర్ రద్దు చేయబడింది.',
      at: new Date(),
    });

    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stockQuantity: item.quantity, salesCount: -item.quantity },
      });
    }
    if (order.paymentStatus === 'paid') {
      order.paymentStatus = 'refunded';
      await Payment.findOneAndUpdate({ orderId: order._id }, { $set: { status: 'refunded' } });
    }
    await order.save();

    res.json({ order });
  })
);

export default router;
