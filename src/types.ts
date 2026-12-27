export type CategoryName =
  | 'All'
  | 'Sarees'
  | 'Maggam Works'
  | 'Computer Works'
  | 'Blouse Designs'
  | 'Lehengas'
  | 'Dress Materials'
  | 'Dresses'
  | 'Offers';

export type ProductCategory = Exclude<CategoryName, 'All' | 'Offers'>;

export interface Product {
  id: string;
  skc: string; // Stock Keeping Code
  category: ProductCategory;
  description: string; // Saree + Color
  colorName: string;
  colorHex: string;
  mrp: number;
  offerPrice: number;
  imageUrl?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  option: string;
}

export interface BookingFormData {
  fullName: string;
  phone: string;
  deliveryMode: 'delivery' | 'pickup';
  address: string;
  city: string;
  pincode: string;
  storeLocation: 'Warangal — Chowrastha' | 'Hanamkonda — Chowrastha';
  visitDate: string;
  paymentMethod: 'COD' | 'UPI' | 'Pay at Store';
  notes: string;
}
