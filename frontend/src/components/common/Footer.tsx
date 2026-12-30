import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  env,
  storePhoneDisplay,
  storePhoneHref,
  whatsappUrl,
} from '../../lib/config';
import { Logo } from './Logo';

const SHOP_LINKS = [
  { to: '/shop', label: 'Shop All Sarees' },
  { to: '/shop?sort=newest', label: 'New Arrivals' },
  { to: '/shop?sort=discount', label: 'Offers & Discounts' },
  { to: '/cart', label: 'Shopping Bag' },
];

const HELP_LINKS = [
  { to: '/orders', label: 'My Orders' },
  { to: '/orders', label: 'Track an Order' },
  { to: '/account', label: 'My Account' },
  { to: '/account', label: 'Saved Addresses' },
];

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-16 bg-plum-950 text-cream-100">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream-200/80">
            Handpicked sarees and handloom weaves from the looms of Telangana and across India —
            delivered to your doorstep with love.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a
              href={whatsappUrl('Hello Brundavan Fashions! I have a question about your sarees.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#1fa855]/15 px-4 py-2 text-sm font-semibold text-emerald-300 ring-1 ring-emerald-400/30 transition hover:bg-emerald-400/20"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              WhatsApp
            </a>
            <a
              href="https://instagram.com/brundavanfashions_wgl"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-cream-100 ring-1 ring-white/20 transition hover:bg-white/20"
            >
              @brundavanfashions_wgl
            </a>
            <a
              href="https://www.youtube.com/@brundavanfashions1_wgl"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-semibold text-cream-100 ring-1 ring-white/20 transition hover:bg-white/20"
            >
              YouTube
            </a>
          </div>
        </div>

        <div>
          <h2 className="font-display text-lg font-bold text-cream-50">Shop</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {SHOP_LINKS.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="text-cream-200/80 transition hover:text-gold-300">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-lg font-bold text-cream-50">Help</h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            {HELP_LINKS.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="text-cream-200/80 transition hover:text-gold-300">
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <a
                href={whatsappUrl('Hello Brundavan Fashions! I need help with my order.')}
                target="_blank"
                rel="noopener noreferrer"
                className="text-cream-200/80 transition hover:text-gold-300"
              >
                WhatsApp Support
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-lg font-bold text-cream-50">Visit our store</h2>
          <ul className="mt-4 space-y-3.5 text-sm text-cream-200/80">
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" aria-hidden="true" />
              <span>{env.storeAddress}</span>
            </li>
            <li className="flex gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" aria-hidden="true" />
              <a href={storePhoneHref()} className="transition hover:text-gold-300">
                {storePhoneDisplay()}
              </a>
            </li>
            <li className="flex gap-2.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" aria-hidden="true" />
              <a href={`mailto:${env.storeEmail}`} className="break-all transition hover:text-gold-300">
                {env.storeEmail}
              </a>
            </li>
            <li className="flex gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" aria-hidden="true" />
              <span>Mon – Sat, 10:00 AM – 8:30 PM</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-cream-200/70 sm:flex-row">
          <p>
            © {year} {env.brandName}. All rights reserved.
          </p>
          <p>Secure payments via Razorpay UPI / Cards · Cash on Delivery available</p>
        </div>
      </div>
    </footer>
  );
}
