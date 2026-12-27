import type { CategoryName, Product, ProductCategory } from '../types';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Sarees',
  'Maggam Works',
  'Computer Works',
  'Blouse Designs',
  'Lehengas',
  'Dress Materials',
  'Dresses',
];

export const CATEGORIES: { name: CategoryName; label: string; subtitle: string }[] = [
  { name: 'Sarees', label: 'Sarees', subtitle: 'Silk & Festive' },
  { name: 'Maggam Works', label: 'Maggam Works', subtitle: 'Handcrafted' },
  { name: 'Computer Works', label: 'Computer Works', subtitle: 'Embroidery' },
  { name: 'Dresses', label: 'Dresses', subtitle: 'Trendy Wear' },
  { name: 'Lehengas', label: 'Lehengas', subtitle: 'Bridal & Party' },
  { name: 'Dress Materials', label: 'Dress Materials', subtitle: 'Unstitched' },
  { name: 'Blouse Designs', label: 'Blouse Designs', subtitle: 'Custom Fit' },
  { name: 'Offers', label: 'Offers', subtitle: 'Special Deals' },
];

export const BLOUSE_OPTIONS = [
  'With Unstitched Blouse Piece',
  'With Fall & Pico Finishing',
  'Custom Maggam Blouse Add-on',
];

// Intentionally empty: Admin adds and edits all products (Category, SKC, MRP, Offer Price)
export const INITIAL_PRODUCTS: Product[] = [];
