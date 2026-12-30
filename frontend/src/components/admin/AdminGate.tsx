import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { hasAdminAccess, useAuth } from '../../context/AuthContext';
import { useAuthModal } from '../../context/AuthModalContext';
import { AuthModal } from '../auth/AuthModal';
import { PageLoader } from '../common/ui';

export function AdminGate({ children }: { children: ReactNode }) {
  const { user, initializing, logout } = useAuth();
  const { openAuthModal } = useAuthModal();

  if (initializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream-50">
        <PageLoader label="Checking your session…" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <div className="flex min-h-screen items-center justify-center bg-cream-50 px-4 py-16">
          <div className="card w-full max-w-md p-8 text-center">
            <img
              src="/images/logo-lockup.png"
              alt="Brundavan Fashions"
              width={360}
              height={367}
              className="mx-auto mb-4 h-auto w-36"
            />
            <h1 className="font-display text-2xl font-bold text-plum-900">Admin sign in</h1>
            <p className="mt-2 text-sm leading-relaxed text-plum-600">
              Sign in with your administrator account to manage products, orders, categories and
              stock.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="btn-primary mt-6 w-full"
            >
              Sign in to admin
            </button>
            <Link to="/" className="btn-ghost mt-2 w-full">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to store
            </Link>
          </div>
        </div>
        <AuthModal />
      </>
    );
  }

  if (!hasAdminAccess(user)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream-50 px-4 py-16">
        <div className="card w-full max-w-md p-8 text-center">
          <img
            src="/images/logo-lockup.png"
            alt="Brundavan Fashions"
            width={360}
            height={367}
            className="mx-auto mb-4 h-auto w-36"
          />
          <h1 className="font-display text-2xl font-bold text-plum-900">Admin access required</h1>
          <p className="mt-2 text-sm leading-relaxed text-plum-600">
            You are signed in as <span className="font-semibold text-plum-900">{user.name}</span>
            {user.email || user.phone ? ` (${user.email || user.phone})` : ''}. This account does
            not have administrator permissions.
          </p>
          <div className="mt-6 space-y-2">
            <Link to="/" className="btn-primary w-full">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to store
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="btn-outline w-full"
            >
              Sign out and use another account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
