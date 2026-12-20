import { Router } from 'express';
import { z } from 'zod';
import { Coupon, Notification, PlatformSetting } from '../models/index.ts';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler, isValidObjectId } from '../utils/helpers.ts';

const router = Router();

router.get(
  '/settings/public',
  asyncHandler(async (_req, res) => {
    const settings = await PlatformSetting.findOne({ key: 'default' })
      .select(
        'appName cityLabel deliveryChargePaise freeDeliveryThresholdPaise minOrderPaise supportEmail supportPhone defaultLanguage'
      )
      .lean();
    res.json({ settings });
  })
);

router.get(
  '/coupons',
  asyncHandler(async (_req, res) => {
    const coupons = await Coupon.find({ active: true }).lean();
    res.json({ coupons });
  })
);

router.post(
  '/coupons/validate',
  asyncHandler(async (req, res) => {
    const schema = z.object({
      code: z.string().trim().min(2).max(32),
      subtotalPaise: z.number().int().min(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, 'Enter a valid coupon code.');

    const coupon = await Coupon.findOne({ code: parsed.data.code.toUpperCase(), active: true }).lean();
    if (!coupon) throw new AppError(404, 'Coupon code not found or inactive.');
    if (parsed.data.subtotalPaise < coupon.minOrderPaise) {
      throw new AppError(
        400,
        `Add ₹${Math.ceil((coupon.minOrderPaise - parsed.data.subtotalPaise) / 100)} more to use ${coupon.code}.`
      );
    }

    const discountPaise = Math.min(
      Math.round((parsed.data.subtotalPaise * coupon.discountPercent) / 100),
      coupon.maxDiscountPaise
    );

    res.json({
      coupon: {
        code: coupon.code,
        discountPercent: coupon.discountPercent,
        discountPaise,
        descriptionEn: coupon.descriptionEn,
        descriptionTe: coupon.descriptionTe,
      },
    });
  })
);

router.get(
  '/notifications',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const notifications = await Notification.find({ userId: req.user!.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    res.json({ notifications });
  })
);

router.patch(
  '/notifications/:id/read',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!isValidObjectId(req.params.id)) throw new AppError(400, 'Invalid notification ID.');
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.id },
      { $set: { read: true } },
      { new: true }
    );
    if (!n) throw new AppError(404, 'Notification not found.');
    res.json({ notification: n });
  })
);

export default router;
