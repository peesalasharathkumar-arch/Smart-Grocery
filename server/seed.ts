import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import {
  User,
  Category,
  Shop,
  Product,
  Coupon,
  PlatformSetting,
  Order,
  Payment,
  Address,
  Notification,
} from './models/index.ts';
import { env } from './config/env.ts';
import { ORDER_STATUS_META } from './utils/helpers.ts';

const IMG_VEG = '/src/assets/images/cat_vegetables_fresh_1797754360798.jpg';
const IMG_FRUITS = '/src/assets/images/cat_fruits_fresh_1797754363007.jpg';
const IMG_GRAINS = '/src/assets/images/cat_grains_staples_1797754360770.jpg';
const IMG_DAIRY = '/src/assets/images/cat_dairy_bakery_1797754361616.jpg';
const IMG_SHOP = '/src/assets/images/shop_storefront_interior_1797754362719.jpg';

export async function seedDatabase(): Promise<void> {
  // Always ensure platform settings singleton exists
  let settings = await PlatformSetting.findOne({ key: 'default' });
  if (!settings) {
    settings = await PlatformSetting.create({
      key: 'default',
      appName: 'Smart Grocery',
      cityLabel: 'Warangal, Telangana',
      deliveryChargePaise: 2500,
      freeDeliveryThresholdPaise: 49900,
      minOrderPaise: 10000,
      commissionPercent: 8,
      supportEmail: 'support@smartgrocery.in',
      supportPhone: '+91 870 245 8900',
      defaultLanguage: 'en',
      adminClaimed: false,
    });
  }

  // If ADMIN_PASSWORD is supplied via environment, sync the super admin account
  if (env.adminPassword && env.adminPassword.length >= 6) {
    const adminHash = await bcrypt.hash(env.adminPassword, 10);
    await User.findOneAndUpdate(
      { email: 'admin@smartgrocery.in' },
      {
        $set: {
          name: 'Smart Grocery Admin',
          phone: '+91 98480 11001',
          passwordHash: adminHash,
          role: 'super_admin',
          status: 'active',
        },
      },
      { upsert: true, new: true }
    );
    settings.adminClaimed = true;
    await settings.save();
  }

  // Only seed catalog and demo records when categories are empty (idempotent)
  const existingCategories = await Category.countDocuments();
  if (existingCategories > 0) {
    return;
  }

  console.log('Seeding Smart Grocery MongoDB database with Warangal sample data...');

  const categoriesData = [
    { slug: 'vegetables', nameEn: 'Vegetables', nameTe: 'కూరగాయలు', imageUrl: IMG_VEG, accent: '#2E7D32', sortOrder: 1 },
    { slug: 'fruits', nameEn: 'Fruits', nameTe: 'పండ్లు', imageUrl: IMG_FRUITS, accent: '#B45309', sortOrder: 2 },
    { slug: 'dairy', nameEn: 'Dairy Products', nameTe: 'పాల ఉత్పత్తులు', imageUrl: IMG_DAIRY, accent: '#0369A1', sortOrder: 3 },
    { slug: 'rice-grains', nameEn: 'Rice & Grains', nameTe: 'బియ్యం & ధాన్యాలు', imageUrl: IMG_GRAINS, accent: '#92400E', sortOrder: 4 },
    { slug: 'cooking-essentials', nameEn: 'Cooking Essentials', nameTe: 'వంట సామాగ్రి', imageUrl: IMG_GRAINS, accent: '#A16207', sortOrder: 5 },
    { slug: 'bakery', nameEn: 'Bakery Products', nameTe: 'బేకరీ ఉత్పత్తులు', imageUrl: IMG_DAIRY, accent: '#9A3412', sortOrder: 6 },
    { slug: 'snacks', nameEn: 'Snacks', nameTe: 'స్నాక్స్', imageUrl: '', accent: '#C2410C', sortOrder: 7 },
    { slug: 'beverages', nameEn: 'Beverages', nameTe: 'పానీయాలు', imageUrl: '', accent: '#0F766E', sortOrder: 8 },
    { slug: 'personal-care', nameEn: 'Personal Care', nameTe: 'వ్యక్తిగత సంరక్షణ', imageUrl: '', accent: '#4338CA', sortOrder: 9 },
    { slug: 'household', nameEn: 'Household Products', nameTe: 'ఇంటి అవసరాలు', imageUrl: '', accent: '#334155', sortOrder: 10 },
  ];

  const categories = await Category.insertMany(categoriesData);
  const catBySlug = new Map(categories.map((c) => [c.slug, c._id]));

  // Ephemeral random hashes for seeded background records (demo login uses controlled endpoint for customer/owner roles only)
  const makeRandomHash = async () => bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);

  const [owner1, owner2, owner3] = await User.insertMany([
    {
      name: 'Ramesh Rao',
      email: 'owner.freshmart@smartgrocery.in',
      phone: '+91 98481 22010',
      passwordHash: await makeRandomHash(),
      role: 'shop_owner',
      status: 'active',
    },
    {
      name: 'Lakshmi Devi',
      email: 'owner.srilakshmi@smartgrocery.in',
      phone: '+91 98482 33020',
      passwordHash: await makeRandomHash(),
      role: 'shop_owner',
      status: 'active',
    },
    {
      name: 'Suresh Reddy',
      email: 'owner.greenbasket@smartgrocery.in',
      phone: '+91 98483 44030',
      passwordHash: await makeRandomHash(),
      role: 'shop_owner',
      status: 'active',
    },
  ]);

  const customerNames = [
    { name: 'Priya Sharma', email: 'priya.customer@smartgrocery.in', phone: '+91 90001 55001' },
    { name: 'Kiran Kumar', email: 'kiran.k@example.in', phone: '+91 90001 55002' },
    { name: 'Anitha Reddy', email: 'anitha.r@example.in', phone: '+91 90001 55003' },
    { name: 'Venkatesh Goud', email: 'venkatesh.g@example.in', phone: '+91 90001 55004' },
    { name: 'Swathi Naidu', email: 'swathi.n@example.in', phone: '+91 90001 55005' },
    { name: 'Srinivas Rao', email: 'srinivas.r@example.in', phone: '+91 90001 55006' },
    { name: 'Madhavi Latha', email: 'madhavi.l@example.in', phone: '+91 90001 55007' },
    { name: 'Praveen Teja', email: 'praveen.t@example.in', phone: '+91 90001 55008' },
    { name: 'Kavitha Devi', email: 'kavitha.d@example.in', phone: '+91 90001 55009' },
    { name: 'Arjun Varma', email: 'arjun.v@example.in', phone: '+91 90001 55010' },
  ];

  const customers = await User.insertMany(
    await Promise.all(
      customerNames.map(async (c) => ({
        ...c,
        passwordHash: await makeRandomHash(),
        role: 'customer',
        status: 'active',
      }))
    )
  );

  // Sample saved addresses for the primary demo customer
  await Address.insertMany([
    {
      userId: customers[0]._id,
      label: 'Home',
      name: 'Priya Sharma',
      phone: '+91 90001 55001',
      line1: 'H.No 2-4-118, Nakkalagutta Main Road',
      city: 'Hanamkonda, Warangal',
      pincode: '506001',
      isDefault: true,
    },
    {
      userId: customers[0]._id,
      label: 'Office',
      name: 'Priya Sharma',
      phone: '+91 90001 55001',
      line1: 'Plot 14, Subedari Commercial Complex',
      city: 'Warangal',
      pincode: '506001',
      isDefault: false,
    },
  ]);

  const shopsData = [
    {
      ownerId: owner1._id,
      shopName: 'Fresh Mart',
      shopNameTe: 'ఫ్రెష్ మార్ట్',
      slug: 'fresh-mart',
      description: 'Farm-fresh daily vegetables, seasonal fruits, dairy, and pantry essentials sourced directly from Warangal growers.',
      area: 'Hanamkonda',
      address: 'Shop 4, Nakkalagutta Road, Hanamkonda',
      city: 'Warangal',
      pincode: '506001',
      phone: '+91 870 251 1120',
      imageUrl: IMG_SHOP,
      deliveryMinutes: '20–30 min',
      openingHours: '6:30 AM – 10:00 PM',
      rating: 4.8,
      status: 'active',
    },
    {
      ownerId: owner2._id,
      shopName: 'Sri Lakshmi Grocery',
      shopNameTe: 'శ్రీ లక్ష్మి కిరాణా',
      slug: 'sri-lakshmi-grocery',
      description: 'Trusted family kirana serving premium Sona Masoori rice, pulses, cold-pressed oils, and festival staples.',
      area: 'Subedari',
      address: '1-8-42, Beside Collectorate Road, Subedari',
      city: 'Warangal',
      pincode: '506001',
      phone: '+91 870 251 2240',
      imageUrl: IMG_GRAINS,
      deliveryMinutes: '25–40 min',
      openingHours: '7:00 AM – 9:30 PM',
      rating: 4.7,
      status: 'active',
    },
    {
      ownerId: owner3._id,
      shopName: 'Green Basket',
      shopNameTe: 'గ్రీన్ బాస్కెట్',
      slug: 'green-basket',
      description: 'Curated neighborhood market specializing in crisp produce, orchard fruits, fresh milk, and artisan bakery goods.',
      area: 'Kazipet',
      address: 'Station Road, Near Fathima Nagar, Kazipet',
      city: 'Warangal',
      pincode: '506003',
      phone: '+91 870 251 3360',
      imageUrl: IMG_VEG,
      deliveryMinutes: '25–35 min',
      openingHours: '7:00 AM – 10:00 PM',
      rating: 4.6,
      status: 'active',
    },
    {
      ownerId: owner1._id,
      shopName: 'Daily Needs Store',
      shopNameTe: 'డైలీ నీడ్స్ స్టోర్',
      slug: 'daily-needs-store',
      description: 'Fast everyday refills for snacks, tea, coffee, biscuits, personal care, and household cleaning supplies.',
      area: 'Warangal Chowrasta',
      address: '11-3-88, Main Road, Warangal Chowrasta',
      city: 'Warangal',
      pincode: '506002',
      phone: '+91 870 251 4480',
      imageUrl: IMG_DAIRY,
      deliveryMinutes: '15–25 min',
      openingHours: '6:00 AM – 10:30 PM',
      rating: 4.5,
      status: 'active',
    },
    {
      ownerId: owner2._id,
      shopName: 'Smart Supermarket',
      shopNameTe: 'స్మార్ట్ సూపర్ మార్కెట్',
      slug: 'smart-supermarket',
      description: 'One-stop modern supermarket in Hunter Road carrying fresh foods, pantry packs, snacks, and home care.',
      area: 'Hunter Road',
      address: 'Door 5-12-90, Hunter Road Junction',
      city: 'Warangal',
      pincode: '506009',
      phone: '+91 870 251 5590',
      imageUrl: IMG_FRUITS,
      deliveryMinutes: '30–45 min',
      openingHours: '8:00 AM – 10:00 PM',
      rating: 4.6,
      status: 'pending',
    },
  ];

  const shops = await Shop.insertMany(shopsData);
  const [freshMart, sriLakshmi, greenBasket, dailyNeeds, smartSuper] = shops;

  // 52 realistic Indian grocery products across all 10 categories & 5 shops
  const catalogRaw: Array<{
    shop: typeof freshMart;
    cat: string;
    nameEn: string;
    nameTe: string;
    price: number;
    mrp: number;
    unit: string;
    stock: number;
    img: string;
    featured?: boolean;
    best?: boolean;
    sales?: number;
  }> = [
    // Vegetables (Fresh Mart & Green Basket)
    { shop: freshMart, cat: 'vegetables', nameEn: 'Fresh Country Tomatoes', nameTe: 'నాటు టమాటాలు', price: 36, mrp: 45, unit: '1 kg', stock: 80, img: IMG_VEG, featured: true, best: true, sales: 142 },
    { shop: freshMart, cat: 'vegetables', nameEn: 'Red Onions', nameTe: 'ఎర్ర ఉల్లిపాయలు', price: 42, mrp: 50, unit: '1 kg', stock: 120, img: IMG_VEG, best: true, sales: 198 },
    { shop: freshMart, cat: 'vegetables', nameEn: 'Tender Lady Finger (Okra)', nameTe: 'బెండకాయలు', price: 48, mrp: 58, unit: '500 g', stock: 45, img: IMG_VEG, featured: true, sales: 87 },
    { shop: freshMart, cat: 'vegetables', nameEn: 'Fresh Spinach Bunch', nameTe: 'పాలకూర కట్ట', price: 22, mrp: 28, unit: '1 bunch', stock: 60, img: IMG_VEG, sales: 112 },
    { shop: freshMart, cat: 'vegetables', nameEn: 'Coriander Leaves', nameTe: 'కొత్తిమీర కట్ట', price: 18, mrp: 25, unit: '1 bunch', stock: 75, img: IMG_VEG, sales: 134 },
    { shop: greenBasket, cat: 'vegetables', nameEn: 'Purple Brinjal', nameTe: 'వంకాయలు', price: 38, mrp: 46, unit: '500 g', stock: 34, img: IMG_VEG, sales: 64 },
    { shop: greenBasket, cat: 'vegetables', nameEn: 'Green Chilies', nameTe: 'పచ్చిమిర్చి', price: 24, mrp: 30, unit: '250 g', stock: 90, img: IMG_VEG, sales: 96 },
    { shop: greenBasket, cat: 'vegetables', nameEn: 'Fresh Ginger', nameTe: 'అల్లం', price: 45, mrp: 55, unit: '250 g', stock: 55, img: IMG_VEG, sales: 72 },
    { shop: freshMart, cat: 'vegetables', nameEn: 'Ooty Carrots', nameTe: 'క్యారెట్లు', price: 54, mrp: 65, unit: '500 g', stock: 42, img: IMG_VEG, sales: 69 },

    // Fruits
    { shop: freshMart, cat: 'fruits', nameEn: 'Banganapalli Mangoes', nameTe: 'బంగినపల్లి మామిడి పండ్లు', price: 140, mrp: 170, unit: '1 kg', stock: 36, img: IMG_FRUITS, featured: true, best: true, sales: 121 },
    { shop: freshMart, cat: 'fruits', nameEn: 'Shimla Red Apples', nameTe: 'సిమ్లా ఆపిల్స్', price: 185, mrp: 220, unit: '1 kg', stock: 28, img: IMG_FRUITS, featured: true, sales: 93 },
    { shop: greenBasket, cat: 'fruits', nameEn: 'Yelakki Bananas', nameTe: 'అరటిపండ్లు', price: 62, mrp: 75, unit: '1 dozen', stock: 50, img: IMG_FRUITS, best: true, sales: 158 },
    { shop: greenBasket, cat: 'fruits', nameEn: 'Ruby Pomegranates', nameTe: 'దానిమ్మ పండ్లు', price: 165, mrp: 195, unit: '1 kg', stock: 24, img: IMG_FRUITS, sales: 82 },
    { shop: greenBasket, cat: 'fruits', nameEn: 'Seedless Green Grapes', nameTe: 'ద్రాక్ష పండ్లు', price: 95, mrp: 115, unit: '500 g', stock: 32, img: IMG_FRUITS, sales: 74 },
    { shop: smartSuper, cat: 'fruits', nameEn: 'Fresh Sweet Lime (Mosambi)', nameTe: 'బత్తాయి పండ్లు', price: 78, mrp: 95, unit: '1 kg', stock: 40, img: IMG_FRUITS, sales: 51 },

    // Dairy Products
    { shop: freshMart, cat: 'dairy', nameEn: 'Farm Fresh Toned Milk', nameTe: 'తాజా పాలు', price: 32, mrp: 34, unit: '500 ml', stock: 95, img: IMG_DAIRY, featured: true, best: true, sales: 245 },
    { shop: freshMart, cat: 'dairy', nameEn: 'Thick Homestyle Curd', nameTe: 'గట్టి పెరుగు', price: 42, mrp: 48, unit: '400 g', stock: 68, img: IMG_DAIRY, best: true, sales: 176 },
    { shop: freshMart, cat: 'dairy', nameEn: 'Fresh Malai Paneer', nameTe: 'తాజా పనీర్', price: 92, mrp: 110, unit: '200 g', stock: 22, img: IMG_DAIRY, sales: 88 },
    { shop: dailyNeeds, cat: 'dairy', nameEn: 'Salted Table Butter', nameTe: 'వెన్న', price: 58, mrp: 64, unit: '100 g', stock: 44, img: IMG_DAIRY, sales: 109 },
    { shop: dailyNeeds, cat: 'dairy', nameEn: 'Brown Farm Eggs', nameTe: 'కోడి గుడ్లు', price: 84, mrp: 96, unit: '12 pcs', stock: 38, img: IMG_DAIRY, sales: 132 },
    { shop: sriLakshmi, cat: 'dairy', nameEn: 'Pure Cow Ghee', nameTe: 'ఆవు నెయ్యి', price: 325, mrp: 365, unit: '500 ml', stock: 16, img: IMG_DAIRY, featured: true, sales: 67 },

    // Rice & Grains
    { shop: sriLakshmi, cat: 'rice-grains', nameEn: 'Aged Sona Masoori Rice', nameTe: 'సోనా మసూరి బియ్యం', price: 340, mrp: 380, unit: '5 kg', stock: 48, img: IMG_GRAINS, featured: true, best: true, sales: 214 },
    { shop: sriLakshmi, cat: 'rice-grains', nameEn: 'Royal Basmati Rice', nameTe: 'బాస్మతి బియ్యం', price: 148, mrp: 175, unit: '1 kg', stock: 60, img: IMG_GRAINS, sales: 103 },
    { shop: sriLakshmi, cat: 'rice-grains', nameEn: 'Unpolished Toor Dal', nameTe: 'కందిపప్పు', price: 168, mrp: 192, unit: '1 kg', stock: 54, img: IMG_GRAINS, best: true, sales: 164 },
    { shop: sriLakshmi, cat: 'rice-grains', nameEn: 'Yellow Moong Dal', nameTe: 'పెసరపప్పు', price: 138, mrp: 158, unit: '1 kg', stock: 42, img: IMG_GRAINS, sales: 91 },
    { shop: sriLakshmi, cat: 'rice-grains', nameEn: 'Red Masoor Dal', nameTe: 'ఎర్ర కందిపప్పు', price: 118, mrp: 135, unit: '1 kg', stock: 39, img: IMG_GRAINS, sales: 56 },
    { shop: sriLakshmi, cat: 'rice-grains', nameEn: 'Chakki Fresh Whole Wheat Atta', nameTe: 'గోధుమ పిండి', price: 245, mrp: 280, unit: '5 kg', stock: 40, img: IMG_GRAINS, sales: 129 },
    { shop: greenBasket, cat: 'rice-grains', nameEn: 'Foxtail Millet (Korralu)', nameTe: 'కొర్రలు', price: 112, mrp: 130, unit: '1 kg', stock: 8, img: IMG_GRAINS, sales: 47 },

    // Cooking Essentials
    { shop: sriLakshmi, cat: 'cooking-essentials', nameEn: 'Cold-Pressed Sunflower Oil', nameTe: 'సన్‌ఫ్లవర్ నూనె', price: 162, mrp: 185, unit: '1 L', stock: 62, img: IMG_GRAINS, best: true, sales: 174 },
    { shop: sriLakshmi, cat: 'cooking-essentials', nameEn: 'Groundnut Cooking Oil', nameTe: 'వేరుశనగ నూనె', price: 215, mrp: 245, unit: '1 L', stock: 34, img: IMG_GRAINS, sales: 89 },
    { shop: sriLakshmi, cat: 'cooking-essentials', nameEn: 'Guntur Red Chili Powder', nameTe: 'కారం పొడి', price: 92, mrp: 110, unit: '250 g', stock: 70, img: IMG_GRAINS, sales: 116 },
    { shop: sriLakshmi, cat: 'cooking-essentials', nameEn: 'Pure Turmeric Powder', nameTe: 'పసుపు పొడి', price: 58, mrp: 70, unit: '200 g', stock: 85, img: IMG_GRAINS, sales: 128 },
    { shop: sriLakshmi, cat: 'cooking-essentials', nameEn: 'Green Cardamom Whole', nameTe: 'యాలకులు', price: 145, mrp: 168, unit: '50 g', stock: 7, img: IMG_GRAINS, sales: 42 },
    { shop: dailyNeeds, cat: 'cooking-essentials', nameEn: 'Iodised Crystal Salt', nameTe: 'ఉప్పు', price: 28, mrp: 30, unit: '1 kg', stock: 140, img: IMG_GRAINS, sales: 205 },
    { shop: smartSuper, cat: 'cooking-essentials', nameEn: 'Pure Mustard Seeds', nameTe: 'ఆవాలు', price: 38, mrp: 45, unit: '200 g', stock: 60, img: IMG_GRAINS, sales: 48 },

    // Bakery Products
    { shop: freshMart, cat: 'bakery', nameEn: 'Whole Wheat Brown Bread', nameTe: 'బ్రౌన్ బ్రెడ్', price: 48, mrp: 55, unit: '400 g', stock: 26, img: IMG_DAIRY, sales: 118 },
    { shop: dailyNeeds, cat: 'bakery', nameEn: 'Soft Milk Bread', nameTe: 'మిల్క్ బ్రెడ్', price: 42, mrp: 45, unit: '400 g', stock: 34, img: IMG_DAIRY, sales: 97 },
    { shop: dailyNeeds, cat: 'bakery', nameEn: 'Cardamom Milk Rusks', nameTe: 'రస్క్ బిస్కెట్లు', price: 55, mrp: 65, unit: '300 g', stock: 42, img: IMG_DAIRY, sales: 68 },
    { shop: greenBasket, cat: 'bakery', nameEn: 'Multigrain Burger Buns', nameTe: 'మల్టీగ్రెయిన్ బన్స్', price: 52, mrp: 60, unit: '4 pcs', stock: 18, img: IMG_DAIRY, sales: 37 },

    // Snacks
    { shop: dailyNeeds, cat: 'snacks', nameEn: 'Crispy Masala Peanuts', nameTe: 'మసాలా పల్లీలు', price: 45, mrp: 55, unit: '200 g', stock: 64, img: '', sales: 114 },
    { shop: dailyNeeds, cat: 'snacks', nameEn: 'Traditional Rice Murukku', nameTe: 'జంతికలు', price: 68, mrp: 80, unit: '250 g', stock: 39, img: '', sales: 85 },
    { shop: dailyNeeds, cat: 'snacks', nameEn: 'Salted Banana Chips', nameTe: 'అరటికాయ చిప్స్', price: 72, mrp: 85, unit: '200 g', stock: 44, img: '', sales: 77 },
    { shop: smartSuper, cat: 'snacks', nameEn: 'Roasted Almonds Pack', nameTe: 'వేయించిన బాదం', price: 245, mrp: 290, unit: '250 g', stock: 20, img: '', sales: 61 },

    // Beverages
    { shop: dailyNeeds, cat: 'beverages', nameEn: 'Assam Leaf Tea Powder', nameTe: 'టీ పొడి', price: 145, mrp: 165, unit: '250 g', stock: 58, img: '', best: true, sales: 149 },
    { shop: dailyNeeds, cat: 'beverages', nameEn: 'South Indian Filter Coffee', nameTe: 'ఫిల్టర్ కాఫీ పొడి', price: 132, mrp: 155, unit: '200 g', stock: 46, img: '', sales: 108 },
    { shop: dailyNeeds, cat: 'beverages', nameEn: 'Fresh Tender Coconut Water', nameTe: 'కొబ్బరి నీళ్ళు', price: 52, mrp: 60, unit: '250 ml', stock: 30, img: '', sales: 63 },
    { shop: freshMart, cat: 'beverages', nameEn: 'Mango Pulp Fruit Drink', nameTe: 'మామిడి జ్యూస్', price: 95, mrp: 110, unit: '1 L', stock: 28, img: '', sales: 54 },

    // Personal Care
    { shop: dailyNeeds, cat: 'personal-care', nameEn: 'Neem & Tulsi Bath Soap', nameTe: 'వేప తులసి సబ్బు', price: 42, mrp: 48, unit: '125 g', stock: 75, img: '', sales: 92 },
    { shop: dailyNeeds, cat: 'personal-care', nameEn: 'Herbal Toothpaste', nameTe: 'హెర్బల్ టూత్‌పేస్ట్', price: 88, mrp: 102, unit: '150 g', stock: 52, img: '', sales: 81 },
    { shop: smartSuper, cat: 'personal-care', nameEn: 'Pure Coconut Hair Oil', nameTe: 'కొబ్బరి నూనె', price: 118, mrp: 135, unit: '250 ml', stock: 40, img: '', sales: 67 },

    // Household Products
    { shop: dailyNeeds, cat: 'household', nameEn: 'Lemon Dishwash Liquid', nameTe: 'డిష్‌వాష్ లిక్విడ్', price: 115, mrp: 132, unit: '500 ml', stock: 48, img: '', sales: 99 },
    { shop: dailyNeeds, cat: 'household', nameEn: 'Laundry Detergent Powder', nameTe: 'బట్టల సబ్బు పొడి', price: 165, mrp: 190, unit: '1 kg', stock: 9, img: '', sales: 122 },
  ];

  const products = await Product.insertMany(
    catalogRaw.map((p) => ({
      shopId: p.shop._id,
      categoryId: catBySlug.get(p.cat),
      nameEn: p.nameEn,
      nameTe: p.nameTe,
      description: `Quality ${p.nameEn.toLowerCase()} stocked fresh at ${p.shop.shopName}, ${p.shop.area}.`,
      pricePaise: p.price * 100,
      mrpPaise: p.mrp * 100,
      unit: p.unit,
      stockQuantity: p.stock,
      imageUrl: p.img,
      isFeatured: Boolean(p.featured),
      isBestSeller: Boolean(p.best),
      salesCount: p.sales || 0,
      status: 'active',
    }))
  );

  await Coupon.insertMany([
    {
      code: 'FRESH10',
      descriptionEn: '10% off orders above ₹300 (up to ₹80)',
      descriptionTe: '₹300 పైబడిన ఆర్డర్లపై 10% తగ్గింపు (గరిష్టం ₹80)',
      discountPercent: 10,
      maxDiscountPaise: 8000,
      minOrderPaise: 30000,
      active: true,
    },
    {
      code: 'WARANGAL15',
      descriptionEn: '15% off first grocery basket above ₹500 (up to ₹120)',
      descriptionTe: '₹500 పైబడిన ఆర్డర్లపై 15% తగ్గింపు (గరిష్టం ₹120)',
      discountPercent: 15,
      maxDiscountPaise: 12000,
      minOrderPaise: 50000,
      active: true,
    },
  ]);

  // Seed realistic orders & payments over the past 7 days for rich dashboards & tracking
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const orderConfigs: Array<{
    num: string;
    daysAgo: number;
    customer: typeof customers[0];
    shop: typeof freshMart;
    prodIndexes: number[];
    qtys: number[];
    status: 'placed' | 'accepted' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';
    paymentMethod: 'cod' | 'razorpay' | 'cash_at_store';
    paymentStatus: 'pending' | 'paid';
    fulfilment: 'delivery' | 'pickup';
  }> = [
    { num: 'SG-261214-1001', daysAgo: 6, customer: customers[1], shop: freshMart, prodIndexes: [0, 1, 15], qtys: [2, 1, 2], status: 'delivered', paymentMethod: 'razorpay', paymentStatus: 'paid', fulfilment: 'delivery' },
    { num: 'SG-261215-1002', daysAgo: 5, customer: customers[2], shop: sriLakshmi, prodIndexes: [21, 23, 28], qtys: [1, 1, 1], status: 'delivered', paymentMethod: 'razorpay', paymentStatus: 'paid', fulfilment: 'delivery' },
    { num: 'SG-261216-1003', daysAgo: 4, customer: customers[3], shop: greenBasket, prodIndexes: [11, 12, 5], qtys: [2, 1, 2], status: 'delivered', paymentMethod: 'cod', paymentStatus: 'paid', fulfilment: 'delivery' },
    { num: 'SG-261217-1004', daysAgo: 3, customer: customers[4], shop: dailyNeeds, prodIndexes: [39, 43, 44], qtys: [2, 1, 1], status: 'delivered', paymentMethod: 'razorpay', paymentStatus: 'paid', fulfilment: 'pickup' },
    { num: 'SG-261218-1005', daysAgo: 2, customer: customers[5], shop: freshMart, prodIndexes: [9, 10, 16], qtys: [1, 1, 2], status: 'delivered', paymentMethod: 'razorpay', paymentStatus: 'paid', fulfilment: 'delivery' },
    { num: 'SG-261219-1006', daysAgo: 1, customer: customers[0], shop: freshMart, prodIndexes: [0, 9, 15, 35], qtys: [2, 1, 2, 1], status: 'out_for_delivery', paymentMethod: 'razorpay', paymentStatus: 'paid', fulfilment: 'delivery' },
    { num: 'SG-261219-1007', daysAgo: 1, customer: customers[6], shop: sriLakshmi, prodIndexes: [21, 26, 29], qtys: [1, 1, 2], status: 'preparing', paymentMethod: 'cod', paymentStatus: 'pending', fulfilment: 'delivery' },
    { num: 'SG-261220-1008', daysAgo: 0, customer: customers[0], shop: sriLakshmi, prodIndexes: [21, 23, 28], qtys: [1, 1, 1], status: 'placed', paymentMethod: 'cod', paymentStatus: 'pending', fulfilment: 'delivery' },
    { num: 'SG-261220-1009', daysAgo: 0, customer: customers[7], shop: freshMart, prodIndexes: [2, 3, 17], qtys: [2, 2, 1], status: 'accepted', paymentMethod: 'razorpay', paymentStatus: 'paid', fulfilment: 'delivery' },
    { num: 'SG-261220-1010', daysAgo: 0, customer: customers[8], shop: dailyNeeds, prodIndexes: [40, 41, 47], qtys: [1, 1, 2], status: 'placed', paymentMethod: 'cash_at_store', paymentStatus: 'pending', fulfilment: 'pickup' },
  ];

  for (const cfg of orderConfigs) {
    const items = cfg.prodIndexes.map((idx, i) => {
      const p = products[idx];
      const qty = cfg.qtys[i];
      return {
        productId: p._id,
        nameEn: p.nameEn,
        nameTe: p.nameTe,
        unit: p.unit,
        pricePaise: p.pricePaise,
        quantity: qty,
        lineTotalPaise: p.pricePaise * qty,
      };
    });
    const subtotalPaise = items.reduce((sum, it) => sum + it.lineTotalPaise, 0);
    const deliveryChargePaise = cfg.fulfilment === 'pickup' || subtotalPaise >= 49900 ? 0 : 2500;
    const totalPaise = subtotalPaise + deliveryChargePaise;
    const createdAt = new Date(now - cfg.daysAgo * dayMs - Math.floor(Math.random() * 3600000));

    const timelineSteps = ['placed'];
    if (['accepted', 'preparing', 'out_for_delivery', 'delivered'].includes(cfg.status)) timelineSteps.push('accepted');
    if (['preparing', 'out_for_delivery', 'delivered'].includes(cfg.status)) timelineSteps.push('preparing');
    if (['out_for_delivery', 'delivered'].includes(cfg.status)) timelineSteps.push('out_for_delivery');
    if (cfg.status === 'delivered') timelineSteps.push('delivered');

    const timeline = timelineSteps.map((st, idx) => ({
      status: st,
      noteEn: ORDER_STATUS_META[st].noteEn,
      noteTe: ORDER_STATUS_META[st].noteTe,
      at: new Date(createdAt.getTime() + idx * 12 * 60000),
    }));

    const order = await Order.create({
      orderNumber: cfg.num,
      customerId: cfg.customer._id,
      shopId: cfg.shop._id,
      items,
      subtotalPaise,
      deliveryChargePaise,
      discountPaise: 0,
      totalPaise,
      couponCode: '',
      fulfilmentType: cfg.fulfilment,
      paymentMethod: cfg.paymentMethod,
      paymentStatus: cfg.paymentStatus,
      orderStatus: cfg.status,
      shippingAddress: {
        name: cfg.customer.name,
        phone: cfg.customer.phone,
        line1: 'Nakkalagutta Main Road, Hanamkonda',
        city: 'Warangal',
        pincode: '506001',
      },
      instructions: 'Call on arrival.',
      timeline,
      createdAt,
      updatedAt: createdAt,
    });

    await Payment.create({
      orderId: order._id,
      customerId: cfg.customer._id,
      paymentGateway: cfg.paymentMethod === 'razorpay' ? 'razorpay_sandbox' : cfg.paymentMethod,
      gatewayOrderId: cfg.paymentMethod === 'razorpay' ? `order_seed_${cfg.num}` : '',
      gatewayPaymentId: cfg.paymentMethod === 'razorpay' ? `pay_seed_${cfg.num}` : '',
      gatewaySignature: '',
      amountPaise: totalPaise,
      status: cfg.paymentStatus,
      verifiedAt: cfg.paymentStatus === 'paid' ? createdAt : undefined,
      createdAt,
    });
  }

  await Notification.create({
    userId: customers[0]._id,
    titleEn: 'Order SG-261219-1006 is out for delivery',
    titleTe: 'ఆర్డర్ SG-261219-1006 డెలివరీకి బయలుదేరింది',
    messageEn: 'Your Fresh Mart groceries are on the way to Nakkalagutta Main Road.',
    messageTe: 'మీ ఫ్రెష్ మార్ట్ సరుకులు నక్కలగుట్ట మెయిన్ రోడ్‌కు వస్తున్నాయి.',
    read: false,
  });

  console.log('Seed completed: 10 categories, 5 Warangal shops, 52 products, 10 customers, 10 orders.');
}
