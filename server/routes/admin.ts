import { Router } from 'express';
import { z } from 'zod';
import {
  AuditLog,
  Category,
  Order,
  Payment,
  PlatformSetting,
  Product,
  Shop,
  User,
} from '../models/index.ts';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler, isValidObjectId, recordAuditLog, slugify } from '../utils/helpers.ts';

const router = Router();

router.use(authenticate, requireRole('super_admin'));

router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const [
      totalCustomers,
      totalShopOwners,
      totalShops,
      pendingShops,
      totalProducts,
      totalOrders,
      revenueAgg,
      recentOrders,
    ] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'shop_owner' }),
      Shop.countDocuments(),
      Shop.countDocuments({ status: 'pending' }),
      Product.countDocuments(),
      Order.countDocuments(),
      Order.aggregate([
        { $match: { orderStatus: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$totalPaise' } } },
      ]),
      Order.find()
        .populate('shopId', 'shopName area')
        .populate('customerId', 'name email')
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
    ]);

    const totalRevenuePaise = revenueAgg[0]?.total || 0;
    const settings = await PlatformSetting.findOne({ key: 'default' }).lean();

    res.json({
      stats: {
        totalCustomers,
        totalShopOwners,
        totalShops,
        pendingShops,
        totalProducts,
        totalOrders,
        totalRevenuePaise,
      },
      settings,
      recentOrders,
    });
  })
);

router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await User.find().select('-passwordHash').sort({ createdAt: -1 }).lean();
    res.json({ users });
  })
);

router.patch(
  '/users/:id/status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid user ID.');
    const schema = z.object({ status: z.enum(['active', 'suspended']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid status.');
    if (req.params.id === req.user!.id && parsed.data.status === 'suspended') {
      throw new AppError(400, 'You cannot suspend your own admin account.');
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { status: parsed.data.status } },
      { new: true }
    ).select('-passwordHash');
    if (!user) throw new AppError(404, 'User not found.');

    await recordAuditLog({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'update_user_status',
      entityType: 'user',
      entityId: user._id.toString(),
      details: `Set ${user.email} status to ${parsed.data.status}`,
    });

    res.json({ user });
  })
);

router.patch(
  '/users/:id/role',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid user ID.');
    const schema = z.object({ role: z.enum(['customer', 'shop_owner', 'super_admin']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid role.');

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { role: parsed.data.role } },
      { new: true }
    ).select('-passwordHash');
    if (!user) throw new AppError(404, 'User not found.');

    await recordAuditLog({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'update_user_role',
      entityType: 'user',
      entityId: user._id.toString(),
      details: `Changed ${user.email} role to ${parsed.data.role}`,
    });

    res.json({ user });
  })
);

router.get(
  '/shops',
  asyncHandler(async (_req, res) => {
    const shops = await Shop.find()
      .populate('ownerId', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();
    const counts = await Product.aggregate([
      { $group: { _id: '$shopId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count as number]));
    res.json({
      shops: shops.map((s) => ({ ...s, productCount: countMap.get(s._id.toString()) || 0 })),
    });
  })
);

router.patch(
  '/shops/:id/status',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid shop ID.');
    const schema = z.object({ status: z.enum(['pending', 'active', 'suspended', 'rejected']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid shop status.');

    const shop = await Shop.findByIdAndUpdate(
      req.params.id,
      { $set: { status: parsed.data.status } },
      { new: true }
    ).populate('ownerId', 'name email phone');
    if (!shop) throw new AppError(404, 'Shop not found.');

    await recordAuditLog({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'update_shop_status',
      entityType: 'shop',
      entityId: shop._id.toString(),
      details: `Set ${shop.shopName} status to ${parsed.data.status}`,
    });

    res.json({ shop });
  })
);

router.get(
  '/products',
  asyncHandler(async (_req, res) => {
    const products = await Product.find()
      .populate('shopId', 'shopName area status')
      .populate('categoryId', 'nameEn nameTe')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ products });
  })
);

router.get(
  '/orders',
  asyncHandler(async (_req, res) => {
    const orders = await Order.find()
      .populate('shopId', 'shopName area')
      .populate('customerId', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();
    const payments = await Payment.find().sort({ createdAt: -1 }).lean();
    const paymentByOrder = new Map(payments.map((p) => [p.orderId.toString(), p]));
    res.json({
      orders: orders.map((o) => ({
        ...o,
        payment: paymentByOrder.get(o._id.toString()) || null,
      })),
    });
  })
);

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    const settings = await PlatformSetting.findOne({ key: 'default' }).lean();
    res.json({ settings });
  })
);

router.put(
  '/settings',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      appName: z.string().trim().min(2).max(80).optional(),
      cityLabel: z.string().trim().min(2).max(80).optional(),
      deliveryChargePaise: z.number().int().min(0).max(50000).optional(),
      freeDeliveryThresholdPaise: z.number().int().min(0).max(500000).optional(),
      minOrderPaise: z.number().int().min(0).max(100000).optional(),
      commissionPercent: z.number().min(0).max(40).optional(),
      supportEmail: z.string().trim().email().optional(),
      supportPhone: z.string().trim().min(6).max(30).optional(),
      defaultLanguage: z.enum(['en', 'te']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid settings.');

    const settings = await PlatformSetting.findOneAndUpdate(
      { key: 'default' },
      { $set: parsed.data },
      { new: true, upsert: true }
    );

    await recordAuditLog({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'update_platform_settings',
      entityType: 'platform_setting',
      entityId: 'default',
      details: `Updated platform settings (${Object.keys(parsed.data).join(', ')})`,
    });

    res.json({ settings });
  })
);

router.post(
  '/categories',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      nameEn: z.string().trim().min(2).max(80),
      nameTe: z.string().trim().min(1).max(80),
      accent: z.string().trim().max(20).optional().default('#2E7D32'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid category.');
    const slug = slugify(parsed.data.nameEn);
    const exists = await Category.exists({ slug });
    if (exists) throw new AppError(409, 'Category already exists.');
    const count = await Category.countDocuments();
    const category = await Category.create({
      slug,
      nameEn: parsed.data.nameEn,
      nameTe: parsed.data.nameTe,
      accent: parsed.data.accent,
      sortOrder: count + 1,
      active: true,
    });
    res.status(201).json({ category });
  })
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid category ID.');
    await Category.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  })
);

router.get(
  '/audit-logs',
  asyncHandler(async (_req, res) => {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(60).lean();
    res.json({ logs });
  })
);

export default router;
