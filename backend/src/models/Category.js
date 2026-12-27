import crypto from 'node:crypto';
import mongoose from 'mongoose';

import { slugify } from '../utils/slug.js';

const IMAGE_URL_REGEX = /^(https?:\/\/|\/)\S+$/i;

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [2, 'Category name must be at least 2 characters'],
      maxlength: [60, 'Category name cannot exceed 60 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 90,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Category description cannot exceed 300 characters'],
      default: '',
    },
    image: {
      url: {
        type: String,
        trim: true,
        default: '',
        validate: {
          validator: (value) => !value || IMAGE_URL_REGEX.test(value),
          message: 'Image URL must be an http(s) URL or an absolute site path',
        },
      },
      publicId: {
        type: String,
        trim: true,
        default: '',
      },
    },
    order: {
      type: Number,
      default: 0,
      min: [0, 'Display order cannot be negative'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Display order must be a whole number',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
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

categorySchema.index({ isActive: 1, order: 1, createdAt: 1 });
categorySchema.index(
  { name: 1 },
  {
    name: 'category_name_unique_ci',
    unique: true,
    collation: { locale: 'en', strength: 2 },
  },
);

categorySchema.pre('validate', function normalizeCategory() {
  if (typeof this.name === 'string') {
    this.name = this.name.replace(/\s+/g, ' ').trim();
  }

  if (!this.slug && this.name) {
    const base = slugify(this.name);
    this.slug = base || `category-${crypto.randomBytes(3).toString('hex')}`;
  }

  if (this.order === null || this.order === undefined || this.order === '') {
    this.order = 0;
  }
});

const Category = mongoose.model('Category', categorySchema);

export default Category;
