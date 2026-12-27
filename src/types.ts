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

export interface Product {
  id: string;
  title: string;
  description: string; // Strictly "Saree + Color" format per client sample requirement
  category: Exclude<CategoryName, 'All' | 'Offers'>;
  colorName: string;
  colorHex: string;
  price: number;
  originalPrice?: number;
  badge?: 'New' | 'Bestseller' | 'Offer';
  isOffer?: boolean;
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
