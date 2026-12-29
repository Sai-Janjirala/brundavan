import Category from '../models/Category.js';
import Product from '../models/Product.js';

const LEGACY_DEMO_SKUS = [
  'BRD-DEMO-001',
  'BRD-DEMO-002',
  'BRD-DEMO-003',
  'BRD-DEMO-004',
  'BRD-DEMO-005',
  'BRD-DEMO-006',
];

const LEGACY_SEEDED_CATEGORIES = [
  {
    name: 'Silk Sarees',
    description:
      'Pure Kanchipuram, Banarasi and Mysore silk sarees woven for weddings, receptions and festive occasions.',
  },
  {
    name: 'Cotton Sarees',
    description: 'Breathable handloom and soft cotton sarees for everyday elegance and comfort.',
  },
  {
    name: 'Pochampally Sarees',
    description:
      'Handwoven Pochampally Ikat sarees from Telangana, known for their vibrant geometric weaves.',
  },
  {
    name: 'Gadwal Sarees',
    description:
      'Signature Gadwal silk-cotton sarees with rich zari borders and traditional pallus.',
  },
  {
    name: 'Designer Sarees',
    description:
      'Contemporary designer drapes with sequins, shimmer and statement blouses for parties and receptions.',
  },
];

export async function removeLegacySeededCatalog() {
  const productResult = await Product.deleteMany({ sku: { $in: LEGACY_DEMO_SKUS } });
  let removedCategories = 0;

  for (const seeded of LEGACY_SEEDED_CATEGORIES) {
    const category = await Category.findOne({
      name: seeded.name,
      description: seeded.description,
    }).select('_id');
    if (!category) continue;

    const remainingProducts = await Product.countDocuments({ category: category._id });
    if (remainingProducts > 0) continue;

    await category.deleteOne();
    removedCategories += 1;
  }

  return {
    removedProducts: productResult.deletedCount || 0,
    removedCategories,
  };
}
