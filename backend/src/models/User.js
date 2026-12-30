import { effectiveRole } from '../utils/admin.js';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { INDIAN_PHONE_REGEX, normalizePhone } from '../utils/phone.js';

export const USER_ROLES = ['customer', 'admin'];
export const AUTH_PROVIDERS = ['password', 'google', 'phone_otp'];

const BCRYPT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PINCODE_REGEX = /^[1-8]\d{5}$/;

const addressSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      trim: true,
      maxlength: [30, 'Address label cannot exceed 30 characters'],
      default: 'Home',
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [80, 'Full name cannot exceed 80 characters'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [INDIAN_PHONE_REGEX, 'Enter a valid 10-digit Indian mobile number'],
    },
    line1: {
      type: String,
      required: [true, 'Address line 1 is required'],
      trim: true,
      maxlength: [150, 'Address line 1 cannot exceed 150 characters'],
    },
    line2: {
      type: String,
      trim: true,
      maxlength: [150, 'Address line 2 cannot exceed 150 characters'],
      default: '',
    },
    landmark: {
      type: String,
      trim: true,
      maxlength: [100, 'Landmark cannot exceed 100 characters'],
      default: '',
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
      maxlength: [60, 'City cannot exceed 60 characters'],
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: [60, 'State cannot exceed 60 characters'],
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required'],
      trim: true,
      match: [PINCODE_REGEX, 'Enter a valid 6-digit Indian pincode'],
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true },
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Enter a valid email address'],
      default: undefined,
    },
    phone: {
      type: String,
      trim: true,
      match: [INDIAN_PHONE_REGEX, 'Enter a valid 10-digit Indian mobile number'],
      default: undefined,
    },
    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    googleId: {
      type: String,
      trim: true,
      default: undefined,
    },
    authProviders: {
      type: [
        {
          type: String,
          enum: {
            values: AUTH_PROVIDERS,
            message: '{VALUE} is not a supported sign-in method',
          },
        },
      ],
      default: [],
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: '{VALUE} is not a valid user role',
      },
      default: 'customer',
    },
    addresses: {
      type: [addressSchema],
      default: [],
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    phoneVerifiedAt: {
      type: Date,
      default: null,
    },
    avatarUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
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
        delete ret.password;
        return ret;
      },
    },
    toObject: { virtuals: true },
  },
);

userSchema.index(
  { email: 1 },
  {
    name: 'user_email_unique',
    unique: true,
    partialFilterExpression: { email: { $type: 'string' } },
  },
);
userSchema.index(
  { phone: 1 },
  {
    name: 'user_phone_unique',
    unique: true,
    partialFilterExpression: { phone: { $type: 'string' } },
  },
);
userSchema.index(
  { googleId: 1 },
  {
    name: 'user_google_id_unique',
    unique: true,
    partialFilterExpression: { googleId: { $type: 'string' } },
  },
);
userSchema.index({ role: 1 });
userSchema.index({ createdAt: -1 });

userSchema.pre('validate', function normalizeUser() {
  if (typeof this.email === 'string') {
    this.email = this.email.trim().toLowerCase();
    if (this.email === '') this.email = undefined;
  }

  if (this.phone) {
    this.phone = normalizePhone(this.phone);
  }
  if (this.phone === '') this.phone = undefined;

  if (!this.email && !this.phone) {
    this.invalidate('email', 'An email address or phone number is required');
  }

  if (Array.isArray(this.addresses) && this.addresses.length > 0) {
    this.addresses.forEach((address) => {
      if (address.phone) address.phone = normalizePhone(address.phone);
      if (address.pincode) address.pincode = String(address.pincode).replace(/[\s-]/g, '');
    });

    let defaultIndex = this.addresses.findIndex((address) => address.isDefault);
    if (defaultIndex === -1) defaultIndex = 0;
    this.addresses.forEach((address, index) => {
      address.isDefault = index === defaultIndex;
    });
  }

  const providers = new Set(Array.isArray(this.authProviders) ? this.authProviders : []);
  if (this.isNew || this.isModified('password')) {
    if (this.password) providers.add('password');
  }
  if (this.googleId) providers.add('google');
  if (this.phoneVerifiedAt) providers.add('phone_otp');

  this.authProviders = [...providers].filter((provider) => AUTH_PROVIDERS.includes(provider));

  if (this.authProviders.length === 0) {
    this.invalidate('authProviders', 'At least one sign-in method is required');
  }
});

userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password') || !this.password) return;
  this.password = await bcrypt.hash(this.password, BCRYPT_ROUNDS);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  if (!this.password || !candidate) return Promise.resolve(false);
  return bcrypt.compare(String(candidate), this.password);
};

userSchema.virtual('isAdmin').get(function isAdmin() {
  return effectiveRole(this) === 'admin';
});

userSchema.methods.hasRole = function hasRole(role) {
  return this.role === role;
};

userSchema.methods.hasProvider = function hasProvider(provider) {
  return Array.isArray(this.authProviders) && this.authProviders.includes(provider);
};

const User = mongoose.model('User', userSchema);

export default User;
