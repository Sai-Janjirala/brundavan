import mongoose from 'mongoose';

export const OTP_PROVIDERS = ['mock', 'msg91', 'twilio'];
export const OTP_PURPOSES = ['login'];

const INDIAN_PHONE_REGEX = /^[6-9]\d{9}$/;

const otpTokenSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [INDIAN_PHONE_REGEX, 'Phone must be a valid 10-digit Indian mobile number'],
    },
    purpose: {
      type: String,
      enum: {
        values: OTP_PURPOSES,
        message: '{VALUE} is not a valid OTP purpose',
      },
      default: 'login',
    },
    codeHash: {
      type: String,
      required: [true, 'OTP hash is required'],
      select: false,
    },
    expiresAt: {
      type: Date,
      required: [true, 'OTP expiry is required'],
    },
    attempts: {
      type: Number,
      default: 0,
      min: [0, 'Attempts cannot be negative'],
      validate: {
        validator: (value) => Number.isInteger(value),
        message: 'Attempts must be a whole number',
      },
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    provider: {
      type: String,
      enum: {
        values: OTP_PROVIDERS,
        message: '{VALUE} is not a supported OTP provider',
      },
      default: 'mock',
    },
    requestIp: {
      type: String,
      trim: true,
      maxlength: 64,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.codeHash;
        return ret;
      },
    },
  },
);

otpTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'otp_token_ttl' });
otpTokenSchema.index({ phone: 1, purpose: 1, consumedAt: 1, createdAt: -1 });

const OtpToken = mongoose.model('OtpToken', otpTokenSchema);

const otpSendEventSchema = new mongoose.Schema(
  {
    phone: {
      type: String,
      required: true,
      trim: true,
      match: INDIAN_PHONE_REGEX,
    },
    requestIp: {
      type: String,
      trim: true,
      maxlength: 64,
      default: '',
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

otpSendEventSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'otp_send_event_ttl' });
otpSendEventSchema.index({ phone: 1, createdAt: -1 });
otpSendEventSchema.index({ requestIp: 1, createdAt: -1 });

export const OtpSendEvent = mongoose.model('OtpSendEvent', otpSendEventSchema);

export default OtpToken;
