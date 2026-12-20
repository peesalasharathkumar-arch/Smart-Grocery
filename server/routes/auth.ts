import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Address, Notification, PlatformSetting, Shop, User } from '../models/index.ts';
import { authenticate, signToken, type AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError, asyncHandler, isValidObjectId, recordAuditLog, slugify } from '../utils/helpers.ts';
import { env } from '../config/env.ts';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(20).optional().default(''),
  password: z.string().min(6).max(100),
  accountType: z.enum(['customer', 'shop_owner']).optional().default('customer'),
  shopName: z.string().trim().min(2).max(120).optional(),
  shopArea: z.string().trim().min(2).max(80).optional(),
  shopAddress: z.string().trim().min(4).max(200).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1).max(100),
});

const claimAdminSchema = z.object({
  name: z.string().trim().min(2).max(120).default('Super Admin'),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(100),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(100),
});

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  line1: z.string().trim().min(5).max(240),
  city: z.string().trim().min(2).max(80).default('Warangal'),
  pincode: z.string().trim().min(4).max(12),
  isDefault: z.boolean().optional().default(false),
});

router.get(
  '/bootstrap-status',
  asyncHandler(async (_req, res) => {
    const adminExists = await User.exists({ role: 'super_admin' });
    const settings = await PlatformSetting.findOne({ key: 'default' }).lean();
    res.json({
      adminClaimed: Boolean(adminExists || settings?.adminClaimed || env.adminPassword),
      allowDemoMode: env.allowDemoMode,
      envAdminConfigured: Boolean(env.adminPassword),
    });
  })
);

router.post(
  '/claim-admin',
  asyncHandler(async (req, res) => {
    if (env.adminPassword) {
      throw new AppError(403, 'Super Admin is managed by environment configuration.');
    }
    const existingAdmin = await User.exists({ role: 'super_admin' });
    if (existingAdmin) {
      throw new AppError(409, 'Super Admin account has already been claimed. Please sign in.');
    }

    const parsed = claimAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid input.');
    }

    const emailTaken = await User.exists({ email: parsed.data.email });
    if (emailTaken) {
      throw new AppError(409, 'An account with this email already exists.');
    }

    // Atomically lock adminClaimed flag first to prevent race conditions
    const lock = await PlatformSetting.findOneAndUpdate(
      { key: 'default', adminClaimed: { $ne: true } },
      { $set: { adminClaimed: true } },
      { new: true }
    );
    if (!lock) {
      throw new AppError(409, 'Super Admin setup has already been completed.');
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const admin = await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: '+91 98480 00001',
      passwordHash,
      role: 'super_admin',
      status: 'active',
    });

    const authUser = {
      id: admin._id.toString(),
      email: admin.email,
      name: admin.name,
      phone: admin.phone,
      role: admin.role,
    };
    await recordAuditLog({
      actorId: authUser.id,
      actorEmail: authUser.email,
      actorRole: authUser.role,
      action: 'claim_super_admin',
      entityType: 'user',
      entityId: authUser.id,
      details: 'First-run Super Admin claimed.',
    });

    res.status(201).json({ token: signToken(authUser), user: authUser });
  })
);

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid registration data.');
    }

    const existing = await User.findOne({ email: parsed.data.email });
    if (existing) {
      throw new AppError(409, 'An account with this email already exists.');
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await User.create({
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      passwordHash,
      role: parsed.data.accountType,
      status: 'active',
    });

    if (parsed.data.accountType === 'shop_owner' && parsed.data.shopName) {
      const baseSlug = slugify(parsed.data.shopName) || 'shop';
      const existsSlug = await Shop.exists({ slug: baseSlug });
      await Shop.create({
        ownerId: user._id,
        shopName: parsed.data.shopName,
        shopNameTe: parsed.data.shopName,
        slug: existsSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug,
        description: 'New partner grocery shop awaiting platform approval.',
        area: parsed.data.shopArea || 'Hanamkonda',
        address: parsed.data.shopAddress || 'Warangal Main Road',
        city: 'Warangal',
        pincode: '506001',
        phone: parsed.data.phone,
        imageUrl: '/src/assets/images/shop_storefront_interior_1797754362719.jpg',
        status: 'pending',
      });
    }

    await Notification.create({
      userId: user._id,
      titleEn: 'Welcome to Smart Grocery',
      titleTe: 'స్మార్ట్ గ్రోసరీకి స్వాగతం',
      messageEn: 'Your account is ready. Browse fresh groceries from local Warangal shops.',
      messageTe: 'మీ ఖాతా సిద్ధంగా ఉంది. వరంగల్ స్థానిక దుకాణాల నుండి తాజా సరుకులను ఆర్డర్ చేయండి.',
    });

    const authUser = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
    };

    res.status(201).json({ token: signToken(authUser), user: authUser });
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid credentials.');
    }

    const user = await User.findOne({ email: parsed.data.email });
    if (!user) {
      throw new AppError(401, 'Invalid email or password.');
    }
    if (user.status !== 'active') {
      throw new AppError(403, 'This account is suspended.');
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const authUser = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
    };

    res.json({ token: signToken(authUser), user: authUser });
  })
);

// Preview-only demo sign-in scoped strictly to customer and shop_owner (never super_admin)
router.post(
  '/demo-login',
  asyncHandler(async (req, res) => {
    if (!env.allowDemoMode) {
      throw new AppError(403, 'Demo sign-in is disabled in this environment.');
    }
    const schema = z.object({ role: z.enum(['customer', 'shop_owner']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'Choose customer or shop_owner demo role.');
    }

    const targetEmail =
      parsed.data.role === 'customer'
        ? 'priya.customer@smartgrocery.in'
        : 'owner.freshmart@smartgrocery.in';

    const user = await User.findOne({ email: targetEmail, role: parsed.data.role, status: 'active' });
    if (!user) {
      throw new AppError(404, 'Demo account not available.');
    }

    const authUser = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
    };

    res.json({ token: signToken(authUser), user: authUser });
  })
);

router.post('/logout', (_req, res) => {
  res.json({ ok: true });
});

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const ownedShops =
      req.user!.role === 'shop_owner' || req.user!.role === 'super_admin'
        ? await Shop.find(req.user!.role === 'super_admin' ? {} : { ownerId: req.user!.id })
            .select('_id shopName shopNameTe slug status area')
            .lean()
        : [];
    const addresses = await Address.find({ userId: req.user!.id }).sort({ isDefault: -1, createdAt: -1 }).lean();
    res.json({ user: req.user, shops: ownedShops, addresses });
  })
);

router.put(
  '/profile',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      phone: z.string().trim().max(20),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid profile data.');
    }
    const updated = await User.findByIdAndUpdate(
      req.user!.id,
      { $set: { name: parsed.data.name, phone: parsed.data.phone } },
      { new: true }
    ).select('-passwordHash');
    if (!updated) throw new AppError(404, 'User not found.');
    res.json({
      user: {
        id: updated._id.toString(),
        email: updated.email,
        name: updated.name,
        phone: updated.phone,
        role: updated.role,
      },
    });
  })
);

router.post(
  '/change-password',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid password payload.');
    }
    const user = await User.findById(req.user!.id);
    if (!user) throw new AppError(404, 'User not found.');

    const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      throw new AppError(400, 'Current password is incorrect.');
    }
    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
    await user.save();
    res.json({ message: 'Password updated successfully.' });
  })
);

router.get(
  '/addresses',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const addresses = await Address.find({ userId: req.user!.id }).sort({ isDefault: -1, createdAt: -1 }).lean();
    res.json({ addresses });
  })
);

router.post(
  '/addresses',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || 'Invalid address.');
    }
    if (parsed.data.isDefault) {
      await Address.updateMany({ userId: req.user!.id }, { $set: { isDefault: false } });
    }
    const addr = await Address.create({ ...parsed.data, userId: req.user!.id });
    res.status(201).json({ address: addr });
  })
);

router.delete(
  '/addresses/:id',
  authenticate,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const id = req.params.id;
    if (!isValidObjectId(id)) throw new AppError(400, 'Invalid address ID.');
    const deleted = await Address.findOneAndDelete({ _id: id, userId: req.user!.id });
    if (!deleted) throw new AppError(404, 'Address not found.');
    res.json({ ok: true });
  })
);

export default router;
