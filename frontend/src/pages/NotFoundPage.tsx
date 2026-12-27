import { Home, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export function NotFoundPage() {
  useDocumentTitle('Page not found');

  return (
    <div className="container-page flex flex-col items-center justify-center py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-plum-100 text-plum-700">
        <SearchX className="h-7 w-7" aria-hidden="true" />
      </div>
      <p className="mt-5 font-display text-5xl font-bold text-plum-950">404</p>
      <h1 className="mt-2 font-display text-2xl font-bold text-plum-950 sm:text-3xl">
        This page seems to have wandered off
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-plum-600">
        The page you&apos;re looking for doesn&apos;t exist or may have been moved. Let&apos;s get
        you back to the sarees.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">
          <Home className="h-4 w-4" aria-hidden="true" />
          Back to home
        </Link>
        <Link to="/shop" className="btn-outline">
          Explore the collection
        </Link>
      </div>
    </div>
  );
}
