import { Link } from 'react-router-dom';
import { env } from '../../lib/config';

export function Logo({
  light = false,
  onClick,
}: {
  light?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      to="/"
      onClick={onClick}
      aria-label={`${env.brandName} — home`}
      className="group inline-flex items-center gap-2.5"
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border shadow-sm transition group-hover:scale-[1.03] ${
          light
            ? 'border-gold-400/30 bg-plum-900 text-gold-300'
            : 'border-gold-400/40 bg-gradient-to-br from-plum-800 to-plum-950 text-gold-300'
        }`}
      >
        <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M16 28c-1.5-5-5.5-8-11-9 3.8-1.2 7-3.9 8.6-7.8C14.2 7.6 15 4 16 4s1.8 3.6 2.4 7.2C20 15.1 23.2 17.8 27 19c-5.5 1-9.5 4-11 9Z"
            fill="currentColor"
          />
          <path
            d="M16 28c-3.2-2.6-6.6-4-10.5-4.4M16 28c3.2-2.6 6.6-4 10.5-4.4"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.55"
          />
        </svg>
      </span>
      <span className="leading-none">
        <span
          className={`block font-display text-[22px] font-bold tracking-tight ${
            light ? 'text-cream-50' : 'text-plum-900'
          }`}
        >
          Brundavan
        </span>
        <span
          className={`mt-1 block text-[9px] font-bold tracking-[0.34em] uppercase ${
            light ? 'text-gold-300' : 'text-plum-600'
          }`}
        >
          Fashions
        </span>
      </span>
    </Link>
  );
}
