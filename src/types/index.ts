export type Language = 'en' | 'te';
export type UserRole = 'customer' | 'shop_owner' | 'super_admin';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status?: 'active' | 'suspended';
  createdAt?: string;
}

export interface CategoryItem {
  _id: string;
  slug: string;
  nameEn: string;
  nameTe: string;
  imageUrl?: string;
  accent?: string;
  sortOrder?: number;
}

export interface ShopItem {
  _id: string;
  ownerId: string | { _id: string; name: string; email: string; phone?: string };
  shopName: string;
  shopNameTe?: string;
  slug: string;
  description: string;
  area: string;
  address: string;
  city: string;
  pincode: string;
  phone?: string;
  imageUrl?: string;
  deliveryMinutes?: string;
  openingHours?: string;
  rating: number;
  status: 'pending' | 'active' | 'suspended' | 'rejected';
  productCount?: number;
}

export interface ProductItem {
  _id: string;
  shopId: ShopItem | string;
  categoryId: CategoryItem | string;
  nameEn: string;
  nameTe: string;
  description: string;
  pricePaise: number;
  mrpPaise: number;
  unit: string;
  stockQuantity: number;
  imageUrl?: string;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  salesCount?: number;
  status: 'active' | 'inactive';
}

export interface CartEntry {
  productId: string;
  quantity: number;
  lineTotalPaise: number;
  product: ProductItem;
}

export interface AddressItem {
  _id: string;
  label: string;
  name: string;
  phone: string;
  line1: string;
  city: string;
  pincode: string;
  isDefault: boolean;
}

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled';

export interface OrderItemLine {
  productId: string;
  nameEn: string;
  nameTe: string;
  unit: string;
  pricePaise: number;
  quantity: number;
  lineTotalPaise: number;
}

export interface OrderRecord {
  _id: string;
  orderNumber: string;
  customerId: string | { _id: string; name: string; email: string; phone?: string };
  shopId: ShopItem | string;
  items: OrderItemLine[];
  subtotalPaise: number;
  deliveryChargePaise: number;
  discountPaise: number;
  totalPaise: number;
  couponCode?: string;
  fulfilmentType: 'delivery' | 'pickup';
  paymentMethod: 'cod' | 'cash_at_store' | 'razorpay';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  orderStatus: OrderStatus;
  shippingAddress: {
    name: string;
    phone: string;
    line1: string;
    city: string;
    pincode: string;
  };
  instructions?: string;
  timeline: Array<{
    status: OrderStatus;
    noteEn: string;
    noteTe: string;
    at: string;
  }>;
  createdAt: string;
  payment?: {
    _id: string;
    paymentGateway: string;
    gatewayOrderId?: string;
    gatewayPaymentId?: string;
    status: string;
    amountPaise: number;
  } | null;
}

export interface PlatformSettings {
  appName: string;
  cityLabel: string;
  deliveryChargePaise: number;
  freeDeliveryThresholdPaise: number;
  minOrderPaise: number;
  commissionPercent?: number;
  supportEmail: string;
  supportPhone: string;
  defaultLanguage: 'en' | 'te';
}

export interface NotificationItem {
  _id: string;
  titleEn: string;
  titleTe: string;
  messageEn: string;
  messageTe: string;
  read: boolean;
  createdAt: string;
}

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function discountPercent(pricePaise: number, mrpPaise: number): number {
  if (!mrpPaise || mrpPaise <= pricePaise) return 0;
  return Math.round(((mrpPaise - pricePaise) / mrpPaise) * 100);
}
