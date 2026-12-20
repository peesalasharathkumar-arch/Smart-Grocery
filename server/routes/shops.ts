import { Router } from 'express';
import { z } from 'zod';
import { Product, Shop } from '../models/index.ts';
import { authenticate, optionalAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler, escapeRegex, isSafeUrl, isValidObjectId, slugify } from '../utils/helpers.ts';

const router = Router();

const shopSchema = z.object({
  shopName: z.string().trim().min(2).max(140),
  shopNameTe: z.string().trim().max(140).optional().default(''),
  description: z.string().trim().max(600).optional().default(''),
  area: z.string().trim().min(2).max(80),
  address: z.string().trim().min(4).max(200),
  city: z.string().trim().min(2).max(80).default('Warangal'),
  pincode: z.string().trim().min(4).max(12).default('506001'),
  phone: z.string().trim().max(20).optional().default(''),
  imageUrl: z.string().trim().max(500).optional().default(''),
  deliveryMinutes: z.string().trim().max(40).optional().default('25–35 min'),
  openingHours: z.string().trim().max(60).optional().default('7:00 AM – 10:00 PM'),
});

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const area = typeof req.query.area === 'string' ? req.query.area.trim() : '';
    const includeAll = req.query.mine === 'true' && req.user;

    const filter: Record<string, unknown> = {};
    if (includeAll && req.user) {
      if (req.user.role === 'shop_owner') {
        filter.ownerId = req.user.id;
      } else if (req.user.role !== 'super_admin') {
        filter.status = 'active';
      }
    } else {
      filter.status = 'active';
    }

    if (area && area !== 'all') {
      filter.area = new RegExp(`^${escapeRegex(area)}$`, 'i');
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ shopName: rx }, { shopNameTe: rx }, { area: rx }, { description: rx }];
    }

    const shops = await Shop.find(filter).sort({ rating: -1, createdAt: 1 }).lean();
    const counts = await Product.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$shopId', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((c) => [c._id.toString(), c.count as number]));

    const areas = await Shop.distinct('area', { status: 'active' });

    res.json({
      shops: shops.map((s) => ({
        ...s,
        productCount: countMap.get(s._id.toString()) || 0,
      })),
      areas: areas.sort(),
    });
  })
);

router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const shop = await Shop.findOne({ slug }).lean();
    if (!shop) {
      throw new AppError(404, 'Shop not found.');
    }
    const productCount = await Product.countDocuments({ shopId: shop._id, status: 'active' });
    res.json({ shop: { ...shop, productCount } });
  })
);

router.get(
  '/:slug/products',
  asyncHandler(async (req, res) => {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const shop = await Shop.findOne({ slug }).lean();
    if (!shop) {
      throw new AppError(404, 'Shop not found.');
    }
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';

    const filter: Record<string, unknown> = { shopId: shop._id, status: 'active' };
    if (category && isValidObjectId(category)) {
      filter.categoryId = category;
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ nameEn: rx }, { nameTe: rx }, { description: rx }];
    }

    const sortSpec: Record<string, 1 | -1> =
      sort === 'price_asc'
        ? { pricePaise: 1 }
        : sort === 'price_desc'
          ? { pricePaise: -1 }
          : sort === 'newest'
            ? { createdAt: -1 }
            : { salesCount: -1 };

    const products = await Product.find(filter)
      .populate('categoryId', 'slug nameEn nameTe accent')
      .populate('shopId', 'shopName shopNameTe slug area status deliveryMinutes')
      .sort(sortSpec)
      .lean();

    res.json({ shop, products });
  })
);

router.post(
  '/',
  authenticate,
  requireRole('shop_owner', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const parsed = shopSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid shop data.');
    }
    if (parsed.data.imageUrl && !isSafeUrl(parsed.data.imageUrl)) {
      throw new AppError(400, 'Invalid image URL.');
    }
    const baseSlug = slugify(parsed.data.shopName) || 'shop';
    const existing = await Shop.exists({ slug: baseSlug });
    const shop = await Shop.create({
      ...parsed.data,
      ownerId: req.user!.id,
      slug: existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug,
      status: req.user!.role === 'super_admin' ? 'active' : 'pending',
    });
    res.status(201).json({ shop });
  })
);

router.put(
  '/:id',
  authenticate,
  requireRole('shop_owner', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid shop ID.');
    const shop = await Shop.findById(req.params.id);
    if (!shop) throw new AppError(404, 'Shop not found.');
    if (req.user!.role !== 'super_admin' && shop.ownerId.toString() !== req.user!.id) {
      throw new AppError(403, 'You can only update your own shop.');
    }
    const parsed = shopSchema.partial().safeParse(req.body);
    if (!parsed.success) throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid input.');
    if (parsed.data.imageUrl && !isSafeUrl(parsed.data.imageUrl)) {
      throw new AppError(400, 'Invalid image URL.');
    }
    Object.assign(shop, parsed.data);
    await shop.save();
    res.json({ shop });
  })
);

router.delete(
  '/:id',
  authenticate,
  requireRole('super_admin'),
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid shop ID.');
    const shop = await Shop.findByIdAndUpdate(req.params.id, { $set: { status: 'suspended' } }, { new: true });
    if (!shop) throw new AppError(404, 'Shop not found.');
    res.json({ shop });
  })
);

export default router;
