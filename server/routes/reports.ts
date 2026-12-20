import { Router } from 'express';
import { Order, Product, Shop } from '../models/index.ts';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { asyncHandler } from '../utils/helpers.ts';

const router = Router();

router.use(authenticate, requireRole('shop_owner', 'super_admin'));

async function getScopeFilter(req: AuthenticatedRequest): Promise<Record<string, unknown>> {
  if (req.user!.role === 'super_admin') {
    return { orderStatus: { $ne: 'cancelled' } };
  }
  const myShops = await Shop.find({ ownerId: req.user!.id }).select('_id').lean();
  return {
    shopId: { $in: myShops.map((s) => s._id) },
    orderStatus: { $ne: 'cancelled' },
  };
}

router.get(
  '/summary',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const match = await getScopeFilter(req);
    const allMatch = { ...match };
    delete allMatch.orderStatus;

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [ordersCount, pendingOrders, completedOrders, todayAgg, totalAgg, productsCount, lowStockCount] =
      await Promise.all([
        Order.countDocuments(allMatch),
        Order.countDocuments({ ...allMatch, orderStatus: { $in: ['placed', 'accepted', 'preparing'] } }),
        Order.countDocuments({ ...allMatch, orderStatus: 'delivered' }),
        Order.aggregate([
          { $match: { ...match, createdAt: { $gte: startOfToday } } },
          { $group: { _id: null, revenuePaise: { $sum: '$totalPaise' }, orders: { $sum: 1 } } },
        ]),
        Order.aggregate([
          { $match: match },
          { $group: { _id: null, revenuePaise: { $sum: '$totalPaise' } } },
        ]),
        req.user!.role === 'super_admin'
          ? Product.countDocuments()
          : Product.countDocuments({ shopId: (allMatch.shopId as { $in: unknown[] }) }),
        req.user!.role === 'super_admin'
          ? Product.countDocuments({ stockQuantity: { $lte: 10 } })
          : Product.countDocuments({ shopId: (allMatch.shopId as { $in: unknown[] }), stockQuantity: { $lte: 10 } }),
      ]);

    res.json({
      totalProducts: productsCount,
      lowStockProducts: lowStockCount,
      totalOrders: ordersCount,
      pendingOrders,
      completedOrders,
      todaySalesPaise: todayAgg[0]?.revenuePaise || 0,
      todayOrders: todayAgg[0]?.orders || 0,
      totalRevenuePaise: totalAgg[0]?.revenuePaise || 0,
    });
  })
);

router.get(
  '/daily',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const match = await getScopeFilter(req);
    const since = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    since.setHours(0, 0, 0, 0);

    const rows = await Order.aggregate([
      { $match: { ...match, createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenuePaise: { $sum: '$totalPaise' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const map = new Map(rows.map((r) => [r._id as string, r]));
    const series = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const found = map.get(key);
      series.push({
        date: key,
        label: d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
        revenue: Math.round((found?.revenuePaise || 0) / 100),
        orders: found?.orders || 0,
      });
    }

    res.json({ series });
  })
);

router.get(
  '/weekly',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const match = await getScopeFilter(req);
    const rows = await Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $isoWeek: '$createdAt' },
          revenuePaise: { $sum: '$totalPaise' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    res.json({
      series: rows.map((r) => ({
        label: `Week ${r._id}`,
        revenue: Math.round(r.revenuePaise / 100),
        orders: r.orders,
      })),
    });
  })
);

router.get(
  '/monthly',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const match = await getScopeFilter(req);
    const rows = await Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          revenuePaise: { $sum: '$totalPaise' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    res.json({
      series: rows.map((r) => ({
        label: r._id,
        revenue: Math.round(r.revenuePaise / 100),
        orders: r.orders,
      })),
    });
  })
);

router.get(
  '/top-products',
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const filter: Record<string, unknown> = {};
    if (req.user!.role === 'shop_owner') {
      const myShops = await Shop.find({ ownerId: req.user!.id }).select('_id').lean();
      filter.shopId = { $in: myShops.map((s) => s._id) };
    }
    const products = await Product.find(filter)
      .sort({ salesCount: -1 })
      .limit(8)
      .select('nameEn nameTe unit pricePaise stockQuantity salesCount')
      .lean();
    res.json({
      products: products.map((p) => ({
        ...p,
        revenueRupees: Math.round((p.pricePaise * p.salesCount) / 100),
      })),
    });
  })
);

export default router;
