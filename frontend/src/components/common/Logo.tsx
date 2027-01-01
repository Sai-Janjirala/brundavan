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
      className="group inline-flex items-center gap-1 sm:gap-2.5"
    >
      <img
        src="/images/logo-mark.png"
        alt=""
        width={320}
        height={260}
        className={`h-8 sm:h-11 w-auto shrink-0 object-contain transition group-hover:scale-[1.03] ${
          light ? 'rounded-xl bg-cream-50 p-1 shadow-sm ring-1 ring-gold-400/40' : ''
        }`}
      />
      <span className="leading-none">
        <span
          className={`block font-display text-lg sm:text-[22px] font-bold tracking-tight ${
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
