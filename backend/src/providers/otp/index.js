import config from '../../config/env.js';
import mockProvider from './mock.provider.js';
import msg91Provider from './msg91.provider.js';
import twilioProvider from './twilio.provider.js';

const PROVIDERS = {
  mock: mockProvider,
  msg91: msg91Provider,
  twilio: twilioProvider,
};

export function getOtpProvider(name = config.otp.provider) {
  const provider = PROVIDERS[name];
  if (!provider) {
    throw new Error(`Unsupported OTP provider: ${name}`);
  }
  return provider;
}

export default getOtpProvider;
