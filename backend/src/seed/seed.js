import { connectDB, disconnectDB } from '../config/db.js';
import config from '../config/env.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import User from '../models/User.js';

const DEFAULT_CATEGORIES = [
  {
    name: 'Silk Sarees',
    description:
      'Pure Kanchipuram, Banarasi and Mysore silk sarees woven for weddings, receptions and festive occasions.',
    order: 1,
  },
  {
    name: 'Cotton Sarees',
    description: 'Breathable handloom and soft cotton sarees for everyday elegance and comfort.',
    order: 2,
  },
  {
    name: 'Pochampally Sarees',
    description: 'Handwoven Pochampally Ikat sarees from Telangana, known for their vibrant geometric weaves.',
    order: 3,
  },
  {
    name: 'Gadwal Sarees',
    description: 'Signature Gadwal silk-cotton sarees with rich zari borders and traditional pallus.',
    order: 4,
  },
  {
    name: 'Designer Sarees',
    description: 'Contemporary designer drapes with sequins, shimmer and statement blouses for parties and receptions.',
    order: 5,
  },
];

const DEMO_PRODUCTS = [
  {
    name: 'Kanchipuram Pure Silk Saree - Maroon',
    sku: 'BRD-DEMO-001',
    category: 'Silk Sarees',
    description:
      'A timeless Kanchipuram pure silk saree in deep maroon with a traditional gold zari border. Handwoven by master weavers for weddings and grand celebrations.',
    mrp: 8999,
    sellingPrice: 6499,
    fabric: 'Kanchipuram Silk',
    color: { name: 'Maroon', hex: '#7B1E2B' },
    occasion: 'Wedding',
    tags: ['silk', 'kanchipuram', 'wedding'],
    stock: 12,
    lowStockThreshold: 3,
    isFeatured: true,
    image: { bg: '7B1E2B', fg: 'F9F3EA', text: 'Kanchipuram Silk' },
  },
  {
    name: 'Banarasi Georgette Silk Saree - Royal Blue',
    sku: 'BRD-DEMO-002',
    category: 'Silk Sarees',
    description:
      'A fluid Banarasi georgette silk saree in royal blue with intricate gold zari butti work. Light on the drape and perfect for receptions and evening events.',
    mrp: 5499,
    sellingPrice: 3999,
    fabric: 'Banarasi Georgette',
    color: { name: 'Royal Blue', hex: '#1F3A93' },
    occasion: 'Reception',
    tags: ['silk', 'banarasi', 'reception'],
    stock: 8,
    lowStockThreshold: 2,
    isFeatured: true,
    image: { bg: '1F3A93', fg: 'F9F3EA', text: 'Banarasi Silk' },
  },
  {
    name: 'Handloom Soft Cotton Saree - Mustard',
    sku: 'BRD-DEMO-003',
    category: 'Cotton Sarees',
    description:
      'A breathable handloom cotton saree in cheerful mustard yellow with a contrasting woven border. An everyday favourite that stays crisp all day.',
    mrp: 1899,
    sellingPrice: 1299,
    fabric: 'Handloom Cotton',
    color: { name: 'Mustard', hex: '#D4A017' },
    occasion: 'Daily Wear',
    tags: ['cotton', 'handloom', 'daily'],
    stock: 20,
    lowStockThreshold: 5,
    isFeatured: false,
    image: { bg: 'D4A017', fg: '3A2A0A', text: 'Handloom Cotton' },
  },
  {
    name: 'Pochampally Ikat Silk Saree - Teal',
    sku: 'BRD-DEMO-004',
    category: 'Pochampally Sarees',
    description:
      'A handwoven Pochampally Ikat silk saree in teal with bold diamond motifs. A GI-tagged Telangana weave that stands out at festive gatherings.',
    mrp: 6499,
    sellingPrice: 4799,
    fabric: 'Pochampally Silk',
    color: { name: 'Teal', hex: '#0F6B6B' },
    occasion: 'Festive',
    tags: ['pochampally', 'ikat', 'silk', 'festive'],
    stock: 10,
    lowStockThreshold: 3,
    isFeatured: true,
    image: { bg: '0F6B6B', fg: 'F9F3EA', text: 'Pochampally Ikat' },
  },
  {
    name: 'Gadwal Handloom Silk Saree - Peacock Green',
    sku: 'BRD-DEMO-005',
    category: 'Gadwal Sarees',
    description:
      'A classic Gadwal silk-cotton saree in peacock green with a broad zari border and traditional temple pallu. Lightweight luxury crafted for festivals.',
    mrp: 7499,
    sellingPrice: 5899,
    fabric: 'Gadwal Silk Cotton',
    color: { name: 'Peacock Green', hex: '#1B7F79' },
    occasion: 'Festive',
    tags: ['gadwal', 'handloom', 'silk', 'festive'],
    stock: 6,
    lowStockThreshold: 2,
    isFeatured: false,
    image: { bg: '1B7F79', fg: 'F9F3EA', text: 'Gadwal Saree' },
  },
  {
    name: 'Designer Sequin Party Saree - Rose Gold',
    sku: 'BRD-DEMO-006',
    category: 'Designer Sarees',
    description:
      'A glamorous rose gold georgette saree covered in delicate sequin work. Made for cocktail parties, sangeet nights and modern celebrations.',
    mrp: 4299,
    sellingPrice: 2999,
    fabric: 'Georgette with Sequins',
    color: { name: 'Rose Gold', hex: '#B76E79' },
    occasion: 'Party',
    tags: ['designer', 'party', 'sequin'],
    stock: 15,
    lowStockThreshold: 4,
    isFeatured: true,
    image: { bg: 'B76E79', fg: 'FFF8F0', text: 'Designer Sequin' },
  },
];

async function seedAdmin() {
  const email = config.admin.email;
  const existing = await User.findOne({ email });

  if (existing) {
    const originalPhone = existing.phone;

    existing.name = config.admin.name;
    existing.role = 'admin';
    existing.isActive = true;
    if (!existing.emailVerifiedAt) existing.emailVerifiedAt = new Date();
    if (config.admin.password) existing.password = config.admin.password;

    const providers = new Set(Array.isArray(existing.authProviders) ? existing.authProviders : []);
    if (config.admin.password) providers.add('password');
    existing.authProviders = [...providers];

    if (!existing.phone && config.admin.phone) existing.phone = config.admin.phone;

    try {
      await existing.save();
    } catch (error) {
      if (error?.code === 11000 && (error?.keyPattern?.phone || error?.keyValue?.phone)) {
        console.warn(
          `[seed] Phone ${config.admin.phone} is already used by another account; keeping the admin's existing phone.`,
        );
        existing.phone = originalPhone || undefined;
        await existing.save();
      } else {
        throw error;
      }
    }
    return { user: existing, created: false };
  }

  if (!config.admin.password) {
    throw new Error('ADMIN_PASSWORD is required to create the admin account.');
  }

  const user = await User.create({
    name: config.admin.name,
    email,
    phone: config.admin.phone,
    password: config.admin.password,
    role: 'admin',
    emailVerifiedAt: new Date(),
  });
  return { user, created: true };
}

async function seedCategories() {
  const existingCount = await Category.countDocuments();
  if (existingCount > 0) return { created: 0, skipped: true };

  let created = 0;
  for (const category of DEFAULT_CATEGORIES) {
    const exists = await Category.findOne({ name: category.name });
    if (exists) continue;
    await Category.create({ ...category, isActive: true });
    created += 1;
  }
  return { created, skipped: false };
}

async function seedDemoProducts() {
  if (String(process.env.SEED_DEMO_DATA || '').toLowerCase() !== 'true') {
    return { created: 0, skipped: true, reason: 'SEED_DEMO_DATA is not enabled' };
  }

  const demoSkus = DEMO_PRODUCTS.map((demo) => demo.sku);
  const existingDemoCount = await Product.countDocuments({ sku: { $in: demoSkus } });
  if (existingDemoCount === demoSkus.length) {
    return { created: 0, skipped: true, reason: 'products already exist' };
  }

  const categories = await Category.find();
  const byName = new Map(categories.map((category) => [category.name.toLowerCase(), category]));
  let created = 0;

  for (const demo of DEMO_PRODUCTS) {
    const category = byName.get(demo.category.toLowerCase());
    if (!category) continue;
    if (await Product.findOne({ sku: demo.sku })) continue;

    const { category: categoryName, image, ...rest } = demo;
    await Product.create({
      ...rest,
      category: category._id,
      images: [
        {
          url: `https://placehold.co/900x1200/${image.bg}/${image.fg}?text=${encodeURIComponent(image.text)}`,
          publicId: '',
          alt: demo.name,
          isCover: true,
        },
      ],
      blousePiece: {
        included: true,
        details: 'Unstitched blouse piece (0.8 m) included',
      },
      length: '5.5 m',
      washCare: 'Dry clean only',
    });
    created += 1;
  }

  return { created, skipped: false };
}

async function seed() {
  await connectDB();
  try {
    const admin = await seedAdmin();
    const categories = await seedCategories();
    const products = await seedDemoProducts();

    console.log(
      `[seed] Admin ${admin.created ? 'created' : 'updated'}: ${admin.user.email}`,
    );
    console.log(
      `[seed] Categories: ${
        categories.skipped ? 'skipped (categories already exist)' : `${categories.created} created`
      }`,
    );
    console.log(
      `[seed] Demo products: ${
        products.skipped
          ? `skipped${products.reason ? ` (${products.reason})` : ''}`
          : `${products.created} created`
      }`,
    );
    console.log('[seed] Completed successfully.');
  } finally {
    await disconnectDB();
  }
}

seed().catch((error) => {
  console.error('[seed] Failed:', error);
  process.exitCode = 1;
});
