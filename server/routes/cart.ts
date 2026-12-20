import { Router } from 'express';
import { z } from 'zod';
import { Cart, PlatformSetting, Product } from '../models/index.ts';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler, isValidObjectId } from '../utils/helpers.ts';

const router = Router();

async function hydrateCart(userId: string) {
  const cart = await Cart.findOne({ userId }).lean();
  const settings = await PlatformSetting.findOne({ key: 'default' }).lean();
  const deliveryChargePaise = settings?.deliveryChargePaise ?? 2500;
  const freeDeliveryThresholdPaise = settings?.freeDeliveryThresholdPaise ?? 49900;

  if (!cart || cart.items.length === 0) {
    return {
      items: [],
      subtotalPaise: 0,
      deliveryChargePaise: 0,
      freeDeliveryThresholdPaise,
      totalPaise: 0,
    };
  }

  const rawItems = cart.items as Array<{
    productId: { toString(): string };
    quantity: number;
  }>;
  const productIds = rawItems.map((i) => i.productId);
  const products = await Product.find({ _id: { $in: productIds }, status: 'active' })
    .populate('shopId', 'shopName shopNameTe slug area status deliveryMinutes')
    .lean();
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const hydratedItems: Array<{
    productId: string;
    quantity: number;
    lineTotalPaise: number;
    product: (typeof products)[number];
  }> = [];

  for (const item of rawItems) {
    const product = productMap.get(item.productId.toString());
    if (!product) continue;
    const qty = Math.min(item.quantity, product.stockQuantity);
    if (qty <= 0) continue;
    hydratedItems.push({
      productId: product._id.toString(),
      quantity: qty,
      lineTotalPaise: product.pricePaise * qty,
      product,
    });
  }

  const subtotalPaise = hydratedItems.reduce((sum, i) => sum + i.lineTotalPaise, 0);
  const appliedDelivery = subtotalPaise === 0 || subtotalPaise >= freeDeliveryThresholdPaise ? 0 : deliveryChargePaise;

  return {
    items: hydratedItems,
    subtotalPaise,
    deliveryChargePaise: appliedDelivery,
    freeDeliveryThresholdPaise,
    totalPaise: subtotalPaise + appliedDelivery,
  };
}

router.get(
  '/',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const data = await hydrateCart(req.user!.id);
    res.json(data);
  })
);

router.post(
  '/items',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      productId: z.string().min(1),
      quantity: z.number().int().min(1).max(99).default(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid cart item.');
    if (!isValidObjectId(parsed.data.productId)) throw new AppError(400, 'Invalid product ID.');

    const product = await Product.findOne({ _id: parsed.data.productId, status: 'active' });
    if (!product) throw new AppError(404, 'Product not available.');
    if (product.stockQuantity < 1) throw new AppError(400, 'This product is out of stock.');

    let cart = await Cart.findOne({ userId: req.user!.id });
    if (!cart) {
      cart = await Cart.create({ userId: req.user!.id, items: [] });
    }

    const existing = cart.items.find((i: { productId: { toString(): string } }) => i.productId.toString() === product._id.toString());
    if (existing) {
      const nextQty = existing.quantity + parsed.data.quantity;
      if (nextQty > product.stockQuantity) {
        throw new AppError(400, `Only ${product.stockQuantity} in stock for ${product.nameEn}.`);
      }
      existing.quantity = nextQty;
    } else {
      if (parsed.data.quantity > product.stockQuantity) {
        throw new AppError(400, `Only ${product.stockQuantity} in stock for ${product.nameEn}.`);
      }
      cart.items.push({
        productId: product._id,
        shopId: product.shopId,
        quantity: parsed.data.quantity,
      });
    }

    await cart.save();
    res.json(await hydrateCart(req.user!.id));
  })
);

router.put(
  '/items/:id',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({ quantity: z.number().int().min(0).max(99) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Invalid quantity.');
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid product ID.');

    const cart = await Cart.findOne({ userId: req.user!.id });
    if (!cart) throw new AppError(404, 'Cart is empty.');

    if (parsed.data.quantity === 0) {
      cart.items = cart.items.filter((i: { productId: { toString(): string } }) => i.productId.toString() !== req.params.id);
    } else {
      const product = await Product.findById(req.params.id);
      if (!product || product.status !== 'active') throw new AppError(404, 'Product unavailable.');
      if (parsed.data.quantity > product.stockQuantity) {
        throw new AppError(400, `Only ${product.stockQuantity} available in stock.`);
      }
      const existing = cart.items.find((i: { productId: { toString(): string } }) => i.productId.toString() === req.params.id);
      if (!existing) throw new AppError(404, 'Item not found in cart.');
      existing.quantity = parsed.data.quantity;
    }

    await cart.save();
    res.json(await hydrateCart(req.user!.id));
  })
);

router.delete(
  '/items/:id',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid product ID.');
    const cart = await Cart.findOne({ userId: req.user!.id });
    if (cart) {
      cart.items = cart.items.filter((i: { productId: { toString(): string } }) => i.productId.toString() !== req.params.id);
      await cart.save();
    }
    res.json(await hydrateCart(req.user!.id));
  })
);

router.delete(
  '/',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await Cart.findOneAndUpdate({ userId: req.user!.id }, { $set: { items: [] } });
    res.json(await hydrateCart(req.user!.id));
  })
);

export default router;
