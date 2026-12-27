import { LockKeyhole } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAuthModal } from '../../context/AuthModalContext';
import { PageLoader } from './ui';

export function AuthGate({
  children,
  title = 'Sign in to continue',
  description = 'Sign in with your email, Google account or phone number to view your orders and check out securely.',
}: {
  children: ReactNode;
  title?: string;
  description?: string;
}) {
  const { user, initializing } = useAuth();
  const { openAuthModal } = useAuthModal();

  if (initializing) return <PageLoader label="Checking your session…" />;

  if (!user) {
    return (
      <div className="container-page py-16">
        <div className="card mx-auto max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-plum-100 text-plum-700">
            <LockKeyhole className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-plum-900">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-plum-600">{description}</p>
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="btn-primary mt-6 w-full"
          >
            Sign in or create an account
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
