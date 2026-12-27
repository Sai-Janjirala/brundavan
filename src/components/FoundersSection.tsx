import { Crown, MapPin, MessageCircle, Phone } from 'lucide-react';

export function FoundersSection() {
  return (
    <section
      id="about"
      className="mx-auto max-w-7xl px-3 py-8 sm:px-6 sm:py-12"
    >
      <div className="overflow-hidden rounded-3xl border border-[#E6D0AA] bg-gradient-to-br from-white via-[#FFFBF2] to-[#F9ECD4] shadow-md">
        <div className="grid grid-cols-1 items-center gap-6 p-5 sm:p-8 lg:grid-cols-12 lg:gap-10">
          {/* Founders Photo */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-white shadow-lg">
              <img
                src="/images/founders.jpg"
                alt="Brundavan Fashions Founders"
                className="aspect-[4/3] w-full object-cover object-top"
              />
            </div>
          </div>

          {/* Story & Showroom Details */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#4A0E5C] px-3.5 py-1 text-xs font-bold text-[#FFE082]">
              <Crown className="h-3.5 w-3.5 fill-[#F3C64F] text-[#F3C64F]" />
              Our Story &amp; Showrooms
            </div>

            <h2 className="font-display mt-3 text-2xl font-bold text-[#4A0E5C] sm:text-3xl">
              Welcome to Brundavan Fashions
            </h2>
            <p className="mt-1 text-xs font-bold tracking-widest text-[#C2185B] uppercase">
              Ladies Emporium &bull; Wholesale &amp; Retail
            </p>

            <p className="mt-3 text-sm leading-relaxed text-[#5E4266]">
              Trusted by over <strong className="text-[#4A0E5C]">50,000+ followers</strong>,
              Brundavan Fashions brings you handpicked Silk Sarees, Bridal Maggam
              Works, Computer Embroidery Blouses, Lehengas, and Dress Materials at
              wholesale-friendly prices across both our Warangal and Hanamkonda
              showrooms.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-2xl bg-white p-3.5 ring-1 ring-[#EFE3D0]">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C2185B]" />
                <div className="text-xs">
                  <p className="font-extrabold text-[#4A0E5C]">
                    Location 1 : WARANGAL
                  </p>
                  <p className="text-[#7D5A88]">Chowrastha, Warangal</p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl bg-white p-3.5 ring-1 ring-[#EFE3D0]">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#C2185B]" />
                <div className="text-xs">
                  <p className="font-extrabold text-[#4A0E5C]">
                    Location 2 : HANAMKONDA
                  </p>
                  <p className="text-[#7D5A88]">Chowrastha, Hanamkonda</p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href="tel:+919985109111"
                className="inline-flex items-center gap-2 rounded-full bg-[#4A0E5C] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#6B1D82]"
              >
                <Phone className="h-4 w-4 text-[#F3C64F]" />
                Call +91 9985109111
              </a>

              <a
                href="https://wa.me/919985109111"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:brightness-95"
              >
                <MessageCircle className="h-4 w-4" />
                Chat on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
