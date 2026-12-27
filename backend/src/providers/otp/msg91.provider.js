import config from '../../config/env.js';
import ApiError from '../../utils/ApiError.js';

const MSG91_FLOW_URL = 'https://control.msg91.com/api/v5/flow/';
const REQUEST_TIMEOUT_MS = 10000;

const msg91Provider = {
  name: 'msg91',

  async sendOtp({ phone, otp }) {
    const { authKey, templateId, senderId } = config.otp.msg91;

    const payload = {
      template_id: templateId,
      short_url: '0',
      recipients: [{ mobiles: `91${phone}`, OTP: otp }],
    };
    if (senderId) payload.sender = senderId;

    let response;
    try {
      response = await fetch(MSG91_FLOW_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          authkey: authKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      console.error('[otp:msg91] network error:', error?.message || error);
      throw ApiError.badGateway('Could not reach the SMS provider. Please try again.');
    }

    const data = await response.json().catch(() => null);
    const status = String(data?.type ?? data?.status ?? '').toLowerCase();
    const failed =
      !response.ok || status === 'error' || status === 'failed' || data?.hasError === true;

    if (failed) {
      console.error('[otp:msg91] send failed:', response.status, data?.message ?? data);
      throw ApiError.badGateway('Could not send the OTP SMS. Please try again.');
    }

    return {
      provider: 'msg91',
      messageId: data?.message ?? data?.request_id ?? null,
    };
  },
};

export default msg91Provider;
