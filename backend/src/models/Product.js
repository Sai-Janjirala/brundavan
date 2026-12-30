import crypto from 'node:crypto';
import mongoose from 'mongoose';

import { round2 } from '../utils/money.js';
import { slugify } from '../utils/slug.js';

export const PRODUCT_IMAGE_LIMIT = 8;

const IMAGE_URL_REGEX = /^(https?:\/\/|\/)\S+$/i;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const moneySetter = (value) =>
  value === null || value === undefined || value === '' ? value : round2(value);

const imageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, 'Image URL is required'],
      trim: true,
      validate: {
        validator: (value) => IMAGE_URL_REGEX.test(value),
        message: 'Image URL must be an http(s) URL or an absolute site path',
      },
    },
    publicId: {
      type: String,
      trim: true,
      default: '',
    },
    alt: {
      type: String,
      trim: true,
      maxlength: [140, 'Image alt text cannot exceed 140 characters'],
      default: '',
    },
    isCover: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
);

const colorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      default: '',
      trim: true,
      maxlength: [40, 'Color name cannot exceed 40 characters'],
    },
    hex: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (value) => !value || HEX_COLOR_REGEX.test(value),
        message: 'Color hex must be a valid 6-digit hex code like #AABBCC',
      },
    },
  },
  { _id: false },
);

const blousePieceSchema = new mongoose.Schema(
  {
    included: {
      type: Boolean,
      default: true,
    },
    details: {
      type: String,
      trim: true,
      maxlength: [160, 'Blouse piece details cannot exceed 160 characters'],
      default: 'Unstitched blouse piece (0.8 m) included',
    },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      minlength: [3, 'Product name must be at least 3 characters'],
      maxlength: [120, 'Product name cannot exceed 120 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 110,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
    },
    sku: {
      type: String,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    mrp: {
      type: Number,
      default: 0,
      min: [0, 'MRP cannot be negative'],
      set: moneySetter,
    },
    sellingPrice: {
      type: Number,
      default: 0,
      min: [0, 'Selling price cannot be negative'],
      set: moneySetter,
    },
    discountPercent: {
      type: Number,
      default: null,
      min: [0, 'Discount percent cannot be negative'],
      max: [100, 'Discount percent cannot exceed 100'],
      validate: {
        validator: (value) => value === null || value === undefined || Number.isInteger(value),
        message: 'Discount percent must be a whole number between 0 and 100',
      },
    },
    saleStart: {
      type: Date,
      default: null,
    },
    saleEnd: {
      type: Date,
      default: null,
    },
    fabric: {
      type: String,
      default: '',
      trim: true,
      maxlength: [60, 'Fabric cannot exceed 60 characters'],
    },
    color: {
      type: colorSchema,
      default: () => ({ name: '', hex: '' }),
    },
    blousePiece: {
      type: blousePieceSchema,
      default: () => ({}),
    },
    length: {
      type: String,
      trim: true,
      maxlength: [60, 'Length cannot exceed 60 characters'],
      default: '5.5 m',
    },
    washCare: {
      type: String,
      trim: true,
      maxlength: [160, 'Wash care cannot exceed 160 characters'],
      default: 'Dry clean only',
    },
    occasion: {
      type: String,
      trim: true,
      maxlength: [80, 'Occasion cannot exceed 80 characters'],
      default: '',
    },
    images: {
      type: [imageSchema],
      default: () => [],
      validate: {
        validator: (images) => Array.isArray(images) && images.length <= PRODUCT_IMAGE_LIMIT,
        message: `A product can have at most ${PRODUCT_IMAGE_LIMIT} images`,
      },
    },
    stock: {
      type: Number,
      default: 0,
      min: [0, 'Stock cannot be negative'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Stock must be a whole number',
      },
    },
    lowStockThreshold: {
      type: Number,
      default: 5,
      min: [0, 'Low stock threshold cannot be negative'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Low stock threshold must be a whole number',
      },
    },
    soldCount: {
      type: Number,
      default: 0,
      min: [0, 'Sold count cannot be negative'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Sold count must be a whole number',
      },
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    tags: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

productSchema.index({ category: 1, isActive: 1, createdAt: -1 });
productSchema.index({ category: 1, isActive: 1, sellingPrice: 1 });
productSchema.index({ fabric: 1, isActive: 1 });
productSchema.index({ 'color.name': 1 });
productSchema.index({ sellingPrice: 1 });
productSchema.index({ isFeatured: 1, isActive: 1, createdAt: -1 });
productSchema.index({ stock: 1 });
productSchema.index({ saleStart: 1, saleEnd: 1 });
productSchema.index(
  { name: 'text', description: 'text', fabric: 'text', tags: 'text', occasion: 'text' },
  {
    name: 'ProductTextIndex',
    weights: { name: 10, fabric: 4, tags: 3, occasion: 2, description: 1 },
  },
);

productSchema.virtual('inStock').get(function inStock() {
  return this.stock > 0;
});

productSchema.virtual('isLowStock').get(function isLowStock() {
  const threshold = this.lowStockThreshold ?? 5;
  return this.stock <= threshold;
});

productSchema.virtual('isSaleActive').get(function isSaleActive() {
  const now = Date.now();
  if (this.saleStart && now < new Date(this.saleStart).getTime()) return false;
  if (this.saleEnd && now > new Date(this.saleEnd).getTime()) return false;
  return true;
});

productSchema.virtual('effectivePrice').get(function effectivePrice() {
  if (!this.isSaleActive) return this.mrp;
  return this.sellingPrice;
});

productSchema.virtual('effectiveDiscountPercent').get(function effectiveDiscountPercent() {
  if (!this.isSaleActive) return 0;
  return this.discountPercent ?? 0;
});

productSchema.virtual('coverImageUrl').get(function coverImageUrl() {
  if (!Array.isArray(this.images) || this.images.length === 0) return '';
  const cover = this.images.find((image) => image && image.isCover) || this.images[0];
  return cover?.url || '';
});

productSchema.pre('validate', function normalizeProduct() {
  // Backfill safe defaults for older client documents so editing/toggling
  // visibility never fails validation because a newer optional field is absent.
  if (this.description == null) this.description = '';
  if (this.fabric == null) this.fabric = '';
  if (!this.color || typeof this.color !== 'object') this.color = { name: '', hex: '' };
  if (this.color.name == null) this.color.name = '';
  if (this.color.hex == null) this.color.hex = '';
  if (this.mrp == null) this.mrp = 0;
  if (this.sellingPrice == null) this.sellingPrice = 0;
  if (this.stock == null) this.stock = 0;
  if (this.lowStockThreshold == null) this.lowStockThreshold = 5;
  if (this.soldCount == null) this.soldCount = 0;
  if (!Array.isArray(this.images)) this.images = [];

  if (!this.slug && this.name) {
    const base = slugify(this.name);
    this.slug = base || `product-${crypto.randomBytes(3).toString('hex')}`;
  }

  if (!this.sku) {
    this.sku = `BF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }

  if (this.discountPercent !== null && this.discountPercent !== undefined) {
    this.discountPercent = Math.round(Number(this.discountPercent));
  }

  if (
    (this.sellingPrice === null || this.sellingPrice === undefined) &&
    this.mrp != null &&
    this.discountPercent != null
  ) {
    this.sellingPrice = round2(Number(this.mrp) * (1 - Number(this.discountPercent) / 100));
  }

  if (
    (this.discountPercent === null || this.discountPercent === undefined) &&
    this.mrp != null &&
    this.sellingPrice != null
  ) {
    this.discountPercent =
      Number(this.mrp) > Number(this.sellingPrice) && Number(this.mrp) > 0
        ? Math.round(((Number(this.mrp) - Number(this.sellingPrice)) / Number(this.mrp)) * 100)
        : 0;
  }

  if (this.mrp != null && this.sellingPrice != null) {
    if (Number(this.mrp) < Number(this.sellingPrice)) {
      this.invalidate('sellingPrice', 'MRP must be greater than or equal to the selling price');
    } else if (this.discountPercent != null && Number(this.mrp) > 0) {
      const derived =
        Number(this.sellingPrice) >= Number(this.mrp)
          ? 0
          : Math.round(
              ((Number(this.mrp) - Number(this.sellingPrice)) / Number(this.mrp)) * 100,
            );
      if (Math.abs(derived - Number(this.discountPercent)) > 1) {
        this.invalidate(
          'discountPercent',
          'Discount percent must match the MRP and selling price (or leave it empty to auto-calculate)',
        );
      }
    }
  }

  if (this.saleStart && this.saleEnd) {
    if (new Date(this.saleEnd).getTime() <= new Date(this.saleStart).getTime()) {
      this.invalidate('saleEnd', 'Sale end date must be after the sale start date');
    }
  }

  if (Array.isArray(this.images) && this.images.length > 0) {
    let coverIndex = this.images.findIndex((image) => image && image.isCover);
    if (coverIndex === -1) coverIndex = 0;
    this.images.forEach((image, index) => {
      if (!image) return;
      image.isCover = index === coverIndex;
      if (!image.alt && this.name) image.alt = this.name;
    });
  }

  if (Array.isArray(this.tags)) {
    this.tags = [
      ...new Set(
        this.tags
          .map((tag) => String(tag).trim().toLowerCase())
          .filter(Boolean),
      ),
    ];
  }
});

const Product = mongoose.model('Product', productSchema);

export default Product;
