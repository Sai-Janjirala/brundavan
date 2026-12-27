import { MapPin, MessageCircle, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer id="contact" className="mt-12 border-t border-[#EEDDBB] bg-[#FDF2DE]">
      {/* About & Quick Links (inspired by Radha Collections structure) */}
      <div
        id="about"
        className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 md:grid-cols-3"
      >
        <div>
          <h3 className="font-display text-xl font-bold text-[#4A0E5C]">
            Brundavan Fashions
          </h3>
          <p className="text-xs font-semibold tracking-widest text-[#C2185B] uppercase">
            Ladies Emporium
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#5E4266]">
            Big Wholesale &amp; Retail destination for Sarees, Maggam Works, Computer
            Embroidery Works, Lehengas, Dress Materials &amp; Designer Blouses.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-bold tracking-wider text-[#4A0E5C] uppercase">
            Customer Care &amp; Policies
          </h4>
          <ul className="mt-3 space-y-2 text-sm text-[#5E4266]">
            <li>Free Pan-India Shipping</li>
            <li>Easy Returns &amp; Exchange</li>
            <li>Custom Maggam &amp; Computer Blouse Stitching</li>
            <li>New Store Visiting Free Gift</li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-bold tracking-wider text-[#4A0E5C] uppercase">
            Visit Our Showrooms
          </h4>
          <div className="mt-3 space-y-2.5 text-sm text-[#5E4266]">
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C2185B]" />
              <span>
                <strong className="text-[#4A0E5C]">Location 1:</strong> Chowrastha,
                Warangal
              </span>
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C2185B]" />
              <span>
                <strong className="text-[#4A0E5C]">Location 2:</strong> Chowrastha,
                Hanamkonda
              </span>
            </p>
            <a
              href="tel:+919985109111"
              className="flex items-center gap-2 font-bold text-[#4A0E5C] hover:text-[#C2185B]"
            >
              <Phone className="h-4 w-4 text-[#C2185B]" />
              +91 9985109111
            </a>
          </div>
        </div>
      </div>

      {/* Reference Bottom Strip */}
      <div className="border-t border-[#E6D0AA] bg-gradient-to-r from-[#FDF2DE] via-[#FFF9EE] to-[#FDF2DE] py-4 pb-20 md:pb-4">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:px-6 lg:flex-row">
          <div className="flex items-center gap-2.5 rounded-full bg-[#4A0E5C] px-4 py-2 text-xs font-bold text-white shadow-sm">
            <MapPin className="h-4 w-4 text-[#F3C64F]" />
            <span>Location 1: WARANGAL &bull; Location 2: HANAMKONDA</span>
          </div>

          <p className="font-display text-center text-base font-bold text-[#5B106E] italic sm:text-lg">
            Be Stylish... Be Traditional... Only at Brundavan Fashions
          </p>

          <a
            href="https://wa.me/919985109111"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-[#4A0E5C] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#C2185B]"
          >
            <MessageCircle className="h-4 w-4 text-[#25D366]" />
            Contact Us: 9985109111
          </a>
        </div>
      </div>
    </footer>
  );
}
