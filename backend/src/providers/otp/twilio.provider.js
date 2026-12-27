import config from '../../config/env.js';
import ApiError from '../../utils/ApiError.js';

const REQUEST_TIMEOUT_MS = 10000;

const twilioProvider = {
  name: 'twilio',

  async sendOtp({ phone, otp, ttlMinutes, senderName }) {
    const { accountSid, authToken, fromNumber, messagingServiceSid } = config.otp.twilio;
    const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;

    const body = new URLSearchParams();
    body.set('To', `+91${phone}`);
    body.set(
      'Body',
      `${otp} is your ${senderName} verification code. Valid for ${ttlMinutes} minutes. Do not share this code with anyone.`,
    );
    if (messagingServiceSid) {
      body.set('MessagingServiceSid', messagingServiceSid);
    } else {
      body.set('From', fromNumber);
    }

    const authHeader = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`;

    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      console.error('[otp:twilio] network error:', error?.message || error);
      throw ApiError.badGateway('Could not reach the SMS provider. Please try again.');
    }

    const data = await response.json().catch(() => null);
    if (!response.ok || data?.sid === undefined) {
      console.error(
        '[otp:twilio] send failed:',
        response.status,
        data?.message || data?.code || data,
      );
      throw ApiError.badGateway('Could not send the OTP SMS. Please try again.');
    }

    return { provider: 'twilio', messageId: data.sid };
  },
};

export default twilioProvider;
