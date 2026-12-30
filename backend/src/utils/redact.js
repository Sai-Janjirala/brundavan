import config from '../config/env.js';

function configuredSecrets() {
  return [
    config.nimbuspost.apiKey,
    config.nimbuspost.apiSecret,
    config.nimbuspost.webhookSecret,
    config.razorpay.keySecret,
    config.razorpay.webhookSecret,
    config.jwt.secret,
    config.cloudinary.apiSecret,
    config.otp.msg91.authKey,
    config.otp.twilio.authToken,
    config.otp.hashSecret,
    config.mongoUri,
  ].filter((secret) => typeof secret === 'string' && secret.length >= 4);
}

export function redactSecrets(value) {
  let text = String(value ?? '');
  for (const secret of configuredSecrets()) {
    text = text.split(secret).join('[redacted]');
  }
  text = text.replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[redacted]');
  text = text.replace(/(Basic\s+)[A-Za-z0-9+/=]+/gi, '$1[redacted]');
  text = text.replace(
    /((?:x-api-key|x-api-secret|authorization|authkey|cookie|set-cookie)\s*[:=]\s*)[^\s,;]+/gi,
    '$1[redacted]',
  );
  return text;
}

export function safeErrorText(error) {
  if (error && typeof error === 'object') {
    const stack = typeof error.stack === 'string' ? error.stack : '';
    const message = typeof error.message === 'string' ? error.message : '';
    return redactSecrets(stack || message || error.name || 'Unknown error');
  }
  return redactSecrets(error);
}

export default { redactSecrets, safeErrorText };
