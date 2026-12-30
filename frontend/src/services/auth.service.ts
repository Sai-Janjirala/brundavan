import { apiRequest } from '../lib/api';
import type {
  AuthPayload,
  LoginInput,
  OtpSendResponse,
  OtpVerifyInput,
  RegisterInput,
  User,
} from '../types';

function withoutEmpty<T extends Record<string, unknown>>(input: T): Partial<T> {
  const output: Partial<T> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null && value !== '') {
      output[key as keyof T] = value as T[keyof T];
    }
  }
  return output;
}

export const authService = {
  getConfig(): Promise<{ otpEnabled: boolean; otpProvider: string }> {
    return apiRequest<{ otpEnabled: boolean; otpProvider: string }>('/auth/config');
  },

  register(input: RegisterInput): Promise<AuthPayload> {
    return apiRequest<AuthPayload>('/auth/register', {
      method: 'POST',
      body: withoutEmpty({ ...input }),
    });
  },

  login(input: LoginInput): Promise<AuthPayload> {
    return apiRequest<AuthPayload>('/auth/login', {
      method: 'POST',
      body: { email: input.email.trim(), password: input.password },
    });
  },

  googleLogin(idToken: string): Promise<AuthPayload> {
    return apiRequest<AuthPayload>('/auth/google', {
      method: 'POST',
      body: { idToken },
    });
  },

  sendOtp(phone: string): Promise<OtpSendResponse> {
    return apiRequest<OtpSendResponse>('/auth/otp/send', {
      method: 'POST',
      body: { phone },
    });
  },

  verifyOtp(input: OtpVerifyInput): Promise<AuthPayload> {
    return apiRequest<AuthPayload>('/auth/otp/verify', {
      method: 'POST',
      body: withoutEmpty({ phone: input.phone, otp: input.otp.trim(), name: input.name?.trim() }),
    });
  },

  async logout(): Promise<void> {
    await apiRequest<null>('/auth/logout', { method: 'POST' });
  },

  async me(): Promise<User> {
    const result = await apiRequest<{ user: User }>('/auth/me');
    return result.user;
  },
};
