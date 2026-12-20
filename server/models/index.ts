import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type UserRole = 'customer' | 'shop_owner' | 'super_admin';
export type UserStatus = 'active' | 'suspended';
export type ShopStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type ProductStatus = 'active' | 'inactive';
export type FulfilmentType = 'delivery' | 'pickup';
export type PaymentMethod = 'cod' | 'cash_at_store' | 'razorpay';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface IUser extends Document {
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    phone: { type: String, default: '', trim: true, maxlength: 20 },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'shop_owner', 'super_admin'], default: 'customer', index: true },
    status: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
  },
  { timestamps: true }
);

export interface ICategory extends Document {
  slug: string;
  nameEn: string;
  nameTe: string;
  imageUrl: string;
  accent: string;
  sortOrder: number;
  active: boolean;
}

const CategorySchema = new Schema<ICategory>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    nameEn: { type: String, required: true, trim: true },
    nameTe: { type: String, required: true, trim: true },
    imageUrl: { type: String, default: '' },
    accent: { type: String, default: '#2E7D32' },
    sortOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export interface IShop extends Document {
  ownerId: Types.ObjectId;
  shopName: string;
  shopNameTe: string;
  slug: string;
  description: string;
  area: string;
  address: string;
  city: string;
  pincode: string;
  phone: string;
  imageUrl: string;
  deliveryMinutes: string;
  openingHours: string;
  rating: number;
  status: ShopStatus;
  createdAt: Date;
  updatedAt: Date;
}

const ShopSchema = new Schema<IShop>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    shopName: { type: String, required: true, trim: true, maxlength: 140 },
    shopNameTe: { type: String, default: '', trim: true, maxlength: 140 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    description: { type: String, default: '', maxlength: 600 },
    area: { type: String, required: true, trim: true, index: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, default: 'Warangal', trim: true },
    pincode: { type: String, default: '506001', trim: true },
    phone: { type: String, default: '', trim: true },
    imageUrl: { type: String, default: '' },
    deliveryMinutes: { type: String, default: '25–35 min' },
    openingHours: { type: String, default: '7:00 AM – 10:00 PM' },
    rating: { type: Number, default: 4.5, min: 0, max: 5 },
    status: { type: String, enum: ['pending', 'active', 'suspended', 'rejected'], default: 'pending', index: true },
  },
  { timestamps: true }
);

export interface IProduct extends Document {
  shopId: Types.ObjectId;
  categoryId: Types.ObjectId;
  nameEn: string;
  nameTe: string;
  description: string;
  pricePaise: number;
  mrpPaise: number;
  unit: string;
  stockQuantity: number;
  imageUrl: string;
  isFeatured: boolean;
  isBestSeller: boolean;
  salesCount: number;
  status: ProductStatus;
  createdAt: Date;
  updatedAt: Date;
}

const ProductSchema = new Schema<IProduct>(
  {
    shopId: { type: Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    nameEn: { type: String, required: true, trim: true, maxlength: 160, index: true },
    nameTe: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, default: '', maxlength: 600 },
    pricePaise: { type: Number, required: true, min: 100 },
    mrpPaise: { type: Number, required: true, min: 100 },
    unit: { type: String, required: true, trim: true, maxlength: 40 },
    stockQuantity: { type: Number, required: true, min: 0, default: 0 },
    imageUrl: { type: String, default: '' },
    isFeatured: { type: Boolean, default: false, index: true },
    isBestSeller: { type: Boolean, default: false, index: true },
    salesCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  },
  { timestamps: true }
);
ProductSchema.index({ nameEn: 'text', nameTe: 'text', description: 'text' });

export interface IAddress extends Document {
  userId: Types.ObjectId;
  label: string;
  name: string;
  phone: string;
  line1: string;
  city: string;
  pincode: string;
  isDefault: boolean;
}

const AddressSchema = new Schema<IAddress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, default: 'Home', trim: true, maxlength: 40 },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    line1: { type: String, required: true, trim: true, maxlength: 240 },
    city: { type: String, default: 'Warangal', trim: true, maxlength: 80 },
    pincode: { type: String, required: true, trim: true, maxlength: 12 },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export interface ICartItem {
  productId: Types.ObjectId;
  shopId: Types.ObjectId;
  quantity: number;
}

export interface ICart extends Document {
  userId: Types.ObjectId;
  items: ICartItem[];
  updatedAt: Date;
}

const CartSchema = new Schema<ICart>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        shopId: { type: Schema.Types.ObjectId, ref: 'Shop', required: true },
        quantity: { type: Number, required: true, min: 1, max: 99 },
      },
    ],
  },
  { timestamps: true }
);

export interface IOrderItem {
  productId: Types.ObjectId;
  nameEn: string;
  nameTe: string;
  unit: string;
  pricePaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface IOrderTimelineEntry {
  status: OrderStatus;
  noteEn: string;
  noteTe: string;
  at: Date;
}

export interface IOrder extends Document {
  orderNumber: string;
  customerId: Types.ObjectId;
  shopId: Types.ObjectId;
  items: IOrderItem[];
  subtotalPaise: number;
  deliveryChargePaise: number;
  discountPaise: number;
  totalPaise: number;
  couponCode: string;
  fulfilmentType: FulfilmentType;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  shippingAddress: {
    name: string;
    phone: string;
    line1: string;
    city: string;
    pincode: string;
  };
  instructions: string;
  timeline: IOrderTimelineEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    shopId: { type: Schema.Types.ObjectId, ref: 'Shop', required: true, index: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
        nameEn: { type: String, required: true },
        nameTe: { type: String, required: true },
        unit: { type: String, required: true },
        pricePaise: { type: Number, required: true },
        quantity: { type: Number, required: true },
        lineTotalPaise: { type: Number, required: true },
      },
    ],
    subtotalPaise: { type: Number, required: true, min: 0 },
    deliveryChargePaise: { type: Number, required: true, min: 0 },
    discountPaise: { type: Number, default: 0, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    couponCode: { type: String, default: '' },
    fulfilmentType: { type: String, enum: ['delivery', 'pickup'], required: true },
    paymentMethod: { type: String, enum: ['cod', 'cash_at_store', 'razorpay'], required: true },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending', index: true },
    orderStatus: {
      type: String,
      enum: ['placed', 'accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled'],
      default: 'placed',
      index: true,
    },
    shippingAddress: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      line1: { type: String, required: true },
      city: { type: String, required: true },
      pincode: { type: String, required: true },
    },
    instructions: { type: String, default: '', maxlength: 300 },
    timeline: [
      {
        status: { type: String, required: true },
        noteEn: { type: String, required: true },
        noteTe: { type: String, required: true },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export interface IPayment extends Document {
  orderId: Types.ObjectId;
  customerId: Types.ObjectId;
  paymentGateway: 'razorpay' | 'razorpay_sandbox' | 'cod' | 'cash_at_store';
  gatewayOrderId: string;
  gatewayPaymentId: string;
  gatewaySignature: string;
  amountPaise: number;
  status: PaymentStatus;
  verifiedAt?: Date;
  createdAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    paymentGateway: { type: String, enum: ['razorpay', 'razorpay_sandbox', 'cod', 'cash_at_store'], required: true },
    gatewayOrderId: { type: String, default: '', index: true },
    gatewayPaymentId: { type: String, default: '', index: true },
    gatewaySignature: { type: String, default: '' },
    amountPaise: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending', index: true },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

export interface ICoupon extends Document {
  code: string;
  descriptionEn: string;
  descriptionTe: string;
  discountPercent: number;
  maxDiscountPaise: number;
  minOrderPaise: number;
  active: boolean;
}

const CouponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    descriptionEn: { type: String, required: true },
    descriptionTe: { type: String, required: true },
    discountPercent: { type: Number, required: true, min: 1, max: 50 },
    maxDiscountPaise: { type: Number, required: true, min: 0 },
    minOrderPaise: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export interface INotification extends Document {
  userId: Types.ObjectId;
  orderId?: Types.ObjectId;
  titleEn: string;
  titleTe: string;
  messageEn: string;
  messageTe: string;
  read: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order' },
    titleEn: { type: String, required: true },
    titleTe: { type: String, required: true },
    messageEn: { type: String, required: true },
    messageTe: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export interface IPlatformSetting extends Document {
  key: string;
  appName: string;
  cityLabel: string;
  deliveryChargePaise: number;
  freeDeliveryThresholdPaise: number;
  minOrderPaise: number;
  commissionPercent: number;
  supportEmail: string;
  supportPhone: string;
  defaultLanguage: 'en' | 'te';
  adminClaimed: boolean;
}

const PlatformSettingSchema = new Schema<IPlatformSetting>(
  {
    key: { type: String, default: 'default', unique: true },
    appName: { type: String, default: 'Smart Grocery' },
    cityLabel: { type: String, default: 'Warangal, Telangana' },
    deliveryChargePaise: { type: Number, default: 2500 },
    freeDeliveryThresholdPaise: { type: Number, default: 49900 },
    minOrderPaise: { type: Number, default: 10000 },
    commissionPercent: { type: Number, default: 8 },
    supportEmail: { type: String, default: 'support@smartgrocery.in' },
    supportPhone: { type: String, default: '+91 870 245 8900' },
    defaultLanguage: { type: String, enum: ['en', 'te'], default: 'en' },
    adminClaimed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export interface IAuditLog extends Document {
  actorId: Types.ObjectId;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorEmail: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String, required: true },
    details: { type: String, default: '' },
  },
  { timestamps: true }
);

export const User = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
export const Category = mongoose.models.Category || mongoose.model<ICategory>('Category', CategorySchema);
export const Shop = mongoose.models.Shop || mongoose.model<IShop>('Shop', ShopSchema);
export const Product = mongoose.models.Product || mongoose.model<IProduct>('Product', ProductSchema);
export const Address = mongoose.models.Address || mongoose.model<IAddress>('Address', AddressSchema);
export const Cart = mongoose.models.Cart || mongoose.model<ICart>('Cart', CartSchema);
export const Order = mongoose.models.Order || mongoose.model<IOrder>('Order', OrderSchema);
export const Payment = mongoose.models.Payment || mongoose.model<IPayment>('Payment', PaymentSchema);
export const Coupon = mongoose.models.Coupon || mongoose.model<ICoupon>('Coupon', CouponSchema);
export const Notification = mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);
export const PlatformSetting =
  mongoose.models.PlatformSetting || mongoose.model<IPlatformSetting>('PlatformSetting', PlatformSettingSchema);
export const AuditLog = mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);
