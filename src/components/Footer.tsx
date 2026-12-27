import { MapPin, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer id="contact" className="mt-10 border-t border-[#EEDDBB] bg-[#FDF2DE]">
      {/* About & Showroom Info */}
      <div
        id="about"
        className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-8 sm:px-6 md:grid-cols-3"
      >
        <div>
          <h3 className="font-display text-xl font-bold text-[#4A0E5C]">
            Brundavan Fashions
          </h3>
          <p className="text-xs font-semibold tracking-widest text-[#C2185B] uppercase">
            Ladies Emporium
          </p>
          <p className="mt-2.5 text-sm leading-relaxed text-[#5E4266]">
            Big Wholesale &amp; Retail destination for Sarees, Maggam Works, Computer
            Embroidery Works, Lehengas, Dress Materials &amp; Designer Blouses.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-bold tracking-wider text-[#4A0E5C] uppercase">
            Customer Care &amp; Policies
          </h4>
          <ul className="mt-2.5 space-y-1.5 text-sm text-[#5E4266]">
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
          <div className="mt-2.5 space-y-2 text-sm text-[#5E4266]">
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C2185B]" />
              <span>
                <strong className="text-[#4A0E5C]">Location 1 :</strong> WARANGAL
                (Chowrastha)
              </span>
            </p>
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C2185B]" />
              <span>
                <strong className="text-[#4A0E5C]">Location 2 :</strong> HANAMKONDA
                (Chowrastha)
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
      <div className="border-t border-[#E6D0AA] bg-gradient-to-r from-[#F9EBD0] via-[#FFF8E8] to-[#F9EBD0] py-3.5 pb-20 md:pb-3.5">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:px-6 lg:flex-row">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#4A0E5C] px-4 py-2 text-xs font-bold text-white shadow-sm">
            <MapPin className="h-5 w-5 shrink-0 text-white" />
            <div className="leading-snug">
              <p>Location 1 : WARANGAL</p>
              <p>Location 2 : HANAMKONDA</p>
            </div>
          </div>

          <p className="font-display text-center text-base font-bold text-[#5B106E] italic sm:text-xl">
            Be Stylish... Be Traditional...
            <br className="hidden sm:inline" /> Only at Brundavan Fashions
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="tel:+919985109111"
              className="flex items-center gap-2 rounded-xl bg-[#4A0E5C] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#C2185B]"
            >
              <Phone className="h-4 w-4 text-white" />
              <div className="leading-tight">
                <p className="text-[10px] font-medium text-white/80">Contact Us :</p>
                <p className="text-sm font-extrabold">9985109111</p>
              </div>
            </a>

            <div className="flex items-center gap-1.5 text-xs font-bold text-[#4A0E5C]">
              <span>Follow Us :</span>
              <a
                href="#contact"
                className="flex h-6 w-6 items-center justify-center rounded bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-[10px] font-bold text-white"
              >
                IG
              </a>
              <a
                href="#contact"
                className="flex h-6 w-6 items-center justify-center rounded bg-[#1877F2] text-[10px] font-bold text-white"
              >
                f
              </a>
              <a
                href="#contact"
                className="flex h-6 w-6 items-center justify-center rounded bg-[#FF0000] text-[10px] font-bold text-white"
              >
                YT
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
