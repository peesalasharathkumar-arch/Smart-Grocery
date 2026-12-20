import { Router } from 'express';
import { z } from 'zod';
import { Category, Product, Shop } from '../models/index.ts';
import { authenticate, optionalAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler, escapeRegex, isSafeUrl, isValidObjectId } from '../utils/helpers.ts';

const router = Router();

const productSchema = z.object({
  shopId: z.string().min(1),
  categoryId: z.string().min(1),
  nameEn: z.string().trim().min(2).max(160),
  nameTe: z.string().trim().min(1).max(160),
  description: z.string().trim().max(600).optional().default(''),
  priceRupees: z.number().positive().max(100000),
  mrpRupees: z.number().positive().max(100000).optional(),
  unit: z.string().trim().min(1).max(40),
  stockQuantity: z.number().int().min(0).max(100000),
  imageUrl: z.string().trim().max(500).optional().default(''),
  isFeatured: z.boolean().optional().default(false),
  isBestSeller: z.boolean().optional().default(false),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await Category.find({ active: true }).sort({ sortOrder: 1 }).lean();
    res.json({ categories });
  })
);

router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const limit = Math.min(Number(req.query.limit || 24), 60);
    const activeShops = await Shop.find({ status: 'active' }).select('_id').lean();
    const shopIds = activeShops.map((s) => s._id);

    const filter: Record<string, unknown> = { status: 'active', shopId: { $in: shopIds } };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ nameEn: rx }, { nameTe: rx }, { description: rx }];
    }

    const products = await Product.find(filter)
      .populate('categoryId', 'slug nameEn nameTe accent')
      .populate('shopId', 'shopName shopNameTe slug area status deliveryMinutes')
      .sort({ salesCount: -1 })
      .limit(limit)
      .lean();

    res.json({ products });
  })
);

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const shopSlug = typeof req.query.shop === 'string' ? req.query.shop.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'popular';
    const featured = req.query.featured === 'true';
    const bestSeller = req.query.bestSeller === 'true';
    const mine = req.query.mine === 'true' && req.user;
    const limit = Math.min(Math.max(Number(req.query.limit || 60), 1), 120);

    const filter: Record<string, unknown> = {};

    if (mine && req.user) {
      if (req.user.role === 'shop_owner') {
        const myShops = await Shop.find({ ownerId: req.user.id }).select('_id').lean();
        filter.shopId = { $in: myShops.map((s) => s._id) };
      }
      // Owner/admin sees inactive items too in their dashboard
    } else {
      filter.status = 'active';
      const activeShops = await Shop.find({ status: 'active' }).select('_id').lean();
      filter.shopId = { $in: activeShops.map((s) => s._id) };
    }

    if (categorySlug && categorySlug !== 'all') {
      if (isValidObjectId(categorySlug)) {
        filter.categoryId = categorySlug;
      } else {
        const cat = await Category.findOne({ slug: categorySlug.toLowerCase() }).select('_id').lean();
        if (cat) filter.categoryId = cat._id;
        else {
          res.json({ products: [] });
          return;
        }
      }
    }

    if (shopSlug && shopSlug !== 'all') {
      const shop = await Shop.findOne({ slug: shopSlug.toLowerCase() }).select('_id').lean();
      if (shop) {
        filter.shopId = shop._id;
      } else {
        res.json({ products: [] });
        return;
      }
    }

    if (featured) filter.isFeatured = true;
    if (bestSeller) filter.isBestSeller = true;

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
            : { salesCount: -1, createdAt: -1 };

    const products = await Product.find(filter)
      .populate('categoryId', 'slug nameEn nameTe accent')
      .populate('shopId', 'shopName shopNameTe slug area status deliveryMinutes')
      .sort(sortSpec)
      .limit(limit)
      .lean();

    res.json({ products });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid product ID.');
    const product = await Product.findById(req.params.id)
      .populate('categoryId', 'slug nameEn nameTe accent')
      .populate('shopId', 'shopName shopNameTe slug area status deliveryMinutes address')
      .lean();
    if (!product) throw new AppError(404, 'Product not found.');
    res.json({ product });
  })
);

router.post(
  '/',
  authenticate,
  requireRole('shop_owner', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid product data.');
    }
    if (!isValidObjectId(parsed.data.shopId) || !isValidObjectId(parsed.data.categoryId)) {
      throw new AppError(400, 'Invalid shop or category ID.');
    }
    if (parsed.data.imageUrl && !isSafeUrl(parsed.data.imageUrl)) {
      throw new AppError(400, 'Invalid image URL.');
    }

    const shop = await Shop.findById(parsed.data.shopId);
    if (!shop) throw new AppError(404, 'Shop not found.');
    if (req.user!.role !== 'super_admin' && shop.ownerId.toString() !== req.user!.id) {
      throw new AppError(403, 'You can only add products to your own shop.');
    }

    const pricePaise = Math.round(parsed.data.priceRupees * 100);
    const mrpPaise = Math.max(pricePaise, Math.round((parsed.data.mrpRupees || parsed.data.priceRupees) * 100));

    const product = await Product.create({
      shopId: shop._id,
      categoryId: parsed.data.categoryId,
      nameEn: parsed.data.nameEn,
      nameTe: parsed.data.nameTe,
      description: parsed.data.description,
      pricePaise,
      mrpPaise,
      unit: parsed.data.unit,
      stockQuantity: parsed.data.stockQuantity,
      imageUrl: parsed.data.imageUrl,
      isFeatured: parsed.data.isFeatured,
      isBestSeller: parsed.data.isBestSeller,
      status: parsed.data.status,
    });

    const populated = await Product.findById(product._id)
      .populate('categoryId', 'slug nameEn nameTe accent')
      .populate('shopId', 'shopName shopNameTe slug area status deliveryMinutes')
      .lean();

    res.status(201).json({ product: populated });
  })
);

router.put(
  '/:id',
  authenticate,
  requireRole('shop_owner', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid product ID.');
    const existing = await Product.findById(req.params.id);
    if (!existing) throw new AppError(404, 'Product not found.');

    const shop = await Shop.findById(existing.shopId);
    if (!shop) throw new AppError(404, 'Shop not found.');
    if (req.user!.role !== 'super_admin' && shop.ownerId.toString() !== req.user!.id) {
      throw new AppError(403, 'You can only edit products in your own shop.');
    }

    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid update data.');
    }
    if (parsed.data.imageUrl !== undefined && !isSafeUrl(parsed.data.imageUrl)) {
      throw new AppError(400, 'Invalid image URL.');
    }

    if (parsed.data.categoryId && isValidObjectId(parsed.data.categoryId)) {
      existing.categoryId = parsed.data.categoryId as unknown as typeof existing.categoryId;
    }
    if (parsed.data.nameEn !== undefined) existing.nameEn = parsed.data.nameEn;
    if (parsed.data.nameTe !== undefined) existing.nameTe = parsed.data.nameTe;
    if (parsed.data.description !== undefined) existing.description = parsed.data.description;
    if (parsed.data.priceRupees !== undefined) {
      existing.pricePaise = Math.round(parsed.data.priceRupees * 100);
    }
    if (parsed.data.mrpRupees !== undefined) {
      existing.mrpPaise = Math.max(existing.pricePaise, Math.round(parsed.data.mrpRupees * 100));
    }
    if (parsed.data.unit !== undefined) existing.unit = parsed.data.unit;
    if (parsed.data.stockQuantity !== undefined) existing.stockQuantity = parsed.data.stockQuantity;
    if (parsed.data.imageUrl !== undefined) existing.imageUrl = parsed.data.imageUrl;
    if (parsed.data.isFeatured !== undefined) existing.isFeatured = parsed.data.isFeatured;
    if (parsed.data.isBestSeller !== undefined) existing.isBestSeller = parsed.data.isBestSeller;
    if (parsed.data.status !== undefined) existing.status = parsed.data.status;

    await existing.save();

    const populated = await Product.findById(existing._id)
      .populate('categoryId', 'slug nameEn nameTe accent')
      .populate('shopId', 'shopName shopNameTe slug area status deliveryMinutes')
      .lean();

    res.json({ product: populated });
  })
);

router.delete(
  '/:id',
  authenticate,
  requireRole('shop_owner', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid product ID.');
    const existing = await Product.findById(req.params.id);
    if (!existing) throw new AppError(404, 'Product not found.');

    const shop = await Shop.findById(existing.shopId);
    if (!shop) throw new AppError(404, 'Shop not found.');
    if (req.user!.role !== 'super_admin' && shop.ownerId.toString() !== req.user!.id) {
      throw new AppError(403, 'You can only remove products from your own shop.');
    }

    await Product.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  })
);

export default router;
