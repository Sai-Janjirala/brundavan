import Razorpay from 'razorpay';

import config from './env.js';

let cachedClient = null;

export function isRazorpayConfigured() {
  return Boolean(config.razorpay.keyId && config.razorpay.keySecret);
}

export function getRazorpayClient() {
  if (!isRazorpayConfigured()) return null;
  if (!cachedClient) {
    cachedClient = new Razorpay({
      key_id: config.razorpay.keyId,
      key_secret: config.razorpay.keySecret,
    });
  }
  return cachedClient;
}
