const mockProvider = {
  name: 'mock',

  async sendOtp({ phone, otp, ttlMinutes, senderName }) {
    console.log(
      `[otp:mock] OTP for +91${phone} (${senderName}, valid ${ttlMinutes} min): ${otp}`,
    );
    return { provider: 'mock', messageId: `mock-${Date.now()}` };
  },
};

export default mockProvider;
