import { GoogleLogin } from '@react-oauth/google';
import type { CredentialResponse } from '@react-oauth/google';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Smartphone,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAuthModal } from '../../context/AuthModalContext';
import { useToast } from '../../context/ToastContext';
import { errorMessage, fieldErrorMap } from '../../lib/api';
import { env } from '../../lib/config';
import {
  INDIAN_PHONE_REGEX,
  normalizePhoneInput,
  validateEmail,
  validateName,
  validateOtp,
  validatePassword,
} from '../../lib/validation';
import { authService } from '../../services/auth.service';
import type { OtpSendResponse } from '../../types';
import { FormField, Modal, Spinner } from '../common/ui';

type OtpStep = 'phone' | 'otp';

function ErrorBanner({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

function OrDivider() {
  return (
    <div className="my-5 flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-plum-900/10" />
      <span className="text-[11px] font-semibold tracking-wider text-plum-500 uppercase">or</span>
      <span className="h-px flex-1 bg-plum-900/10" />
    </div>
  );
}

export function AuthModal() {
  const { isOpen, mode, openAuthModal, closeAuthModal } = useAuthModal();
  const { login, register, loginWithGoogle, verifyOtp } = useAuth();
  const { showToast } = useToast();

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [otpEnabled, setOtpEnabled] = useState<boolean | null>(null);
  const [otpStep, setOtpStep] = useState<OtpStep>('phone');
  const [otpPhone, setOtpPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpName, setOtpName] = useState('');
  const [otpInfo, setOtpInfo] = useState<OtpSendResponse | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    authService
      .getConfig()
      .then((config) => {
        if (!cancelled) setOtpEnabled(Boolean(config.otpEnabled));
      })
      .catch(() => {
        if (!cancelled) setOtpEnabled(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && mode === 'otp' && otpEnabled === false) {
      openAuthModal('login');
    }
  }, [isOpen, mode, otpEnabled, openAuthModal]);

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');
    setFieldErrors({});
    setSubmitting(false);
    setShowLoginPassword(false);
    setShowRegPassword(false);
    if (mode === 'login') {
      setLoginPassword('');
    } else if (mode === 'register') {
      setRegPassword('');
    } else {
      setOtpStep('phone');
      setOtpCode('');
      setOtpName('');
      setOtpInfo(null);
      setCooldown(0);
    }
  }, [isOpen, mode]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const applyError = (error: unknown) => {
    const map = fieldErrorMap(error);
    const keys = Object.keys(map);
    if (keys.length > 0) {
      setFieldErrors(map);
      setFormError('');
    } else {
      setFormError(errorMessage(error));
    }
  };

  const firstName = (name: string) => name.trim().split(/\s+/)[0] || 'there';

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const emailError = validateEmail(loginEmail);
    if (emailError) errors.email = emailError;
    if (!loginPassword) errors.password = 'Password is required.';
    setFieldErrors(errors);
    setFormError('');
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const user = await login({ email: loginEmail.trim(), password: loginPassword });
      showToast(`Welcome back, ${firstName(user.name)}!`, 'success');
      closeAuthModal();
    } catch (error) {
      applyError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const nameError = validateName(regName);
    if (nameError) errors.name = nameError;
    const emailError = validateEmail(regEmail);
    if (emailError) errors.email = emailError;
    const normalizedPhone = regPhone.trim() ? normalizePhoneInput(regPhone) : '';
    if (normalizedPhone && !INDIAN_PHONE_REGEX.test(normalizedPhone)) {
      errors.phone = 'Enter a valid 10-digit Indian mobile number.';
    }
    const passwordError = validatePassword(regPassword);
    if (passwordError) errors.password = passwordError;
    setFieldErrors(errors);
    setFormError('');
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const user = await register({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: normalizedPhone || undefined,
        password: regPassword,
      });
      showToast(`Welcome to Brundavan Fashions, ${firstName(user.name)}!`, 'success');
      closeAuthModal();
    } catch (error) {
      applyError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (response: CredentialResponse) => {
    const credential = response.credential;
    if (!credential) {
      setFormError('Google did not return a sign-in credential. Please try again.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      const user = await loginWithGoogle(credential);
      showToast(`Welcome, ${firstName(user.name)}!`, 'success');
      closeAuthModal();
    } catch (error) {
      applyError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const sendOtpCode = async (isResend: boolean) => {
    const normalized = normalizePhoneInput(otpPhone);
    if (!INDIAN_PHONE_REGEX.test(normalized)) {
      setFieldErrors({ phone: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }
    setSubmitting(true);
    setFormError('');
    setFieldErrors({});
    try {
      const info = await authService.sendOtp(normalized);
      setOtpInfo(info);
      setOtpPhone(info.phone || normalized);
      setOtpStep('otp');
      setOtpCode('');
      setCooldown(info.resendAfterSeconds || 30);
      showToast(isResend ? 'A new OTP has been sent.' : 'OTP sent to your mobile number.', 'success');
    } catch (error) {
      applyError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendOtpCode(false);
  };

  const handleVerifyOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const otpError = validateOtp(otpCode);
    if (otpError) errors.otp = otpError;
    if (otpName.trim()) {
      const nameError = validateName(otpName);
      if (nameError) errors.name = nameError;
    }
    setFieldErrors(errors);
    setFormError('');
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const user = await verifyOtp({
        phone: otpPhone,
        otp: otpCode.trim(),
        name: otpName.trim() || undefined,
      });
      showToast(`Welcome, ${firstName(user.name)}!`, 'success');
      closeAuthModal();
    } catch (error) {
      applyError(error);
    } finally {
      setSubmitting(false);
    }
  };

  const resetOtpToPhone = () => {
    setOtpStep('phone');
    setOtpCode('');
    setFieldErrors({});
    setFormError('');
  };

  const title =
    mode === 'login'
      ? 'Welcome back'
      : mode === 'register'
        ? 'Create your account'
        : 'Sign in with OTP';

  const subtitle =
    mode === 'login'
      ? 'Sign in to check out faster and track your orders.'
      : mode === 'register'
        ? 'Join Brundavan Fashions for a seamless shopping experience.'
        : otpStep === 'otp' && otpInfo
          ? `Enter the 6-digit code sent to +91 ${otpInfo.phone}`
          : "We'll send a one-time code to your mobile number.";

  return (
    <Modal
      open={isOpen}
      onClose={() => {
        if (!submitting) closeAuthModal();
      }}
      title={title}
      subtitle={subtitle}
      size="sm"
    >
      <div className="mb-5 flex justify-center">
        <img
          src="/images/logo-lockup.png"
          alt={env.brandName}
          width={360}
          height={367}
          className="h-auto w-28 sm:w-36"
        />
      </div>
      <ErrorBanner message={formError} />

      {mode === 'login' ? (
        <>
          <form onSubmit={handleLogin} noValidate className="space-y-4">
            <FormField label="Email address" htmlFor="login-email" error={fieldErrors.email} required>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={loginEmail}
                onChange={(event) => setLoginEmail(event.target.value)}
                className="input"
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="login-password"
              error={fieldErrors.password}
              required
            >
              <div className="relative">
                <input
                  id="login-password"
                  type={showLoginPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(event) => setLoginPassword(event.target.value)}
                  className="input pr-11"
                  placeholder="Enter your password"
                  aria-invalid={Boolean(fieldErrors.password)}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((value) => !value)}
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-plum-600 hover:bg-plum-100"
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                >
                  {showLoginPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? <Spinner className="h-4 w-4" /> : null}
              Sign in
            </button>
          </form>

          {env.googleClientId || otpEnabled === true ? <OrDivider /> : null}

          {env.googleClientId ? (
            <div className="flex justify-center overflow-hidden">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() =>
                  setFormError('Google sign-in was cancelled or failed. Please try again.')
                }
                theme="outline"
                size="large"
                shape="pill"
                text="continue_with"
                width={280}
              />
            </div>
          ) : null}

          {otpEnabled === true ? (
            <button
              type="button"
              onClick={() => openAuthModal('otp')}
              className="btn-outline mt-4 w-full"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              Sign in with phone OTP
            </button>
          ) : null}

          <p className="mt-5 text-center text-sm text-plum-600">
            New to Brundavan?{' '}
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="link-quiet font-semibold"
            >
              Create an account
            </button>
          </p>
        </>
      ) : null}

      {mode === 'register' ? (
        <>
          <form onSubmit={handleRegister} noValidate className="space-y-4">
            <FormField label="Full name" htmlFor="reg-name" error={fieldErrors.name} required>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={regName}
                onChange={(event) => setRegName(event.target.value)}
                className="input"
                placeholder="e.g. Ananya Sharma"
                aria-invalid={Boolean(fieldErrors.name)}
              />
            </FormField>

            <FormField label="Email address" htmlFor="reg-email" error={fieldErrors.email} required>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={regEmail}
                onChange={(event) => setRegEmail(event.target.value)}
                className="input"
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
              />
            </FormField>

            <FormField
              label="Mobile number"
              htmlFor="reg-phone"
              error={fieldErrors.phone}
              hint="Optional — used for delivery updates."
            >
              <input
                id="reg-phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={regPhone}
                onChange={(event) => setRegPhone(normalizePhoneInput(event.target.value))}
                className="input"
                placeholder="10-digit mobile number"
                aria-invalid={Boolean(fieldErrors.phone)}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="reg-password"
              error={fieldErrors.password}
              hint="At least 8 characters."
              required
            >
              <div className="relative">
                <input
                  id="reg-password"
                  type={showRegPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={(event) => setRegPassword(event.target.value)}
                  className="input pr-11"
                  placeholder="Create a password"
                  aria-invalid={Boolean(fieldErrors.password)}
                />
                <button
                  type="button"
                  onClick={() => setShowRegPassword((value) => !value)}
                  className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-plum-600 hover:bg-plum-100"
                  aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                >
                  {showRegPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </FormField>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? <Spinner className="h-4 w-4" /> : null}
              Create account
            </button>
          </form>

          {env.googleClientId ? <OrDivider /> : null}

          {env.googleClientId ? (
            <div className="flex justify-center overflow-hidden">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() =>
                  setFormError('Google sign-up was cancelled or failed. Please try again.')
                }
                theme="outline"
                size="large"
                shape="pill"
                text="signup_with"
                width={280}
              />
            </div>
          ) : null}

          <p className="mt-5 text-center text-sm text-plum-600">
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="link-quiet font-semibold"
            >
              Sign in
            </button>
          </p>
        </>
      ) : null}

      {mode === 'otp' && otpStep === 'phone' ? (
        <>
          <form onSubmit={handleRequestOtp} noValidate className="space-y-4">
            <FormField
              label="Mobile number"
              htmlFor="otp-phone"
              error={fieldErrors.phone}
              hint="We'll send a 6-digit verification code by SMS."
              required
            >
              <div className="flex items-stretch">
                <span className="flex items-center rounded-l-xl border border-r-0 border-plum-900/15 bg-plum-50 px-3.5 text-sm font-semibold text-plum-800">
                  +91
                </span>
                <input
                  id="otp-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={otpPhone}
                  onChange={(event) => setOtpPhone(normalizePhoneInput(event.target.value))}
                  className="input rounded-l-none"
                  placeholder="10-digit mobile number"
                  aria-invalid={Boolean(fieldErrors.phone)}
                />
              </div>
            </FormField>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? <Spinner className="h-4 w-4" /> : null}
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              Send OTP
            </button>
          </form>

          <OrDivider />

          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="btn-outline w-full"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            Sign in with email instead
          </button>
        </>
      ) : null}

      {mode === 'otp' && otpStep === 'otp' ? (
        <>
          {otpInfo?.devOtp ? (
            <div className="mb-4 rounded-xl border border-gold-300 bg-gold-100 px-3.5 py-3 text-sm text-plum-900">
              <p className="font-semibold">Development mode</p>
              <p className="mt-0.5">
                Use OTP{' '}
                <span className="font-mono text-base font-bold tracking-[0.2em]">
                  {otpInfo.devOtp}
                </span>
              </p>
            </div>
          ) : null}

          <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
            <FormField label="OTP code" htmlFor="otp-code" error={fieldErrors.otp} required>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-plum-500"
                  aria-hidden="true"
                />
                <input
                  id="otp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otpCode}
                  onChange={(event) =>
                    setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  className="input pl-10 text-center font-mono text-lg tracking-[0.4em]"
                  placeholder="••••••"
                  aria-invalid={Boolean(fieldErrors.otp)}
                />
              </div>
            </FormField>

            <FormField
              label="Your name"
              htmlFor="otp-name"
              error={fieldErrors.name}
              hint="Only needed if you're new to Brundavan Fashions."
            >
              <input
                id="otp-name"
                type="text"
                autoComplete="name"
                value={otpName}
                onChange={(event) => setOtpName(event.target.value)}
                className="input"
                placeholder="e.g. Ananya Sharma"
                aria-invalid={Boolean(fieldErrors.name)}
              />
            </FormField>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? <Spinner className="h-4 w-4" /> : null}
              Verify &amp; sign in
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between gap-2 text-sm">
            <button
              type="button"
              onClick={resetOtpToPhone}
              disabled={submitting}
              className="link-quiet inline-flex items-center gap-1 font-semibold"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Change number
            </button>
            {cooldown > 0 ? (
              <span className="text-plum-500">Resend in {cooldown}s</span>
            ) : (
              <button
                type="button"
                onClick={() => void sendOtpCode(true)}
                disabled={submitting}
                className="link-quiet font-semibold"
              >
                Resend OTP
              </button>
            )}
          </div>
        </>
      ) : null}
    </Modal>
  );
}
