import { ArrowRight, CheckCircle2, Crown } from 'lucide-react';

interface HeroSectionProps {
  onShopNow: () => void;
}

const HIGHLIGHTS_ROW_1 = ['Sarees', 'Maggam Works', 'Computer Embroidery Works'];
const HIGHLIGHTS_ROW_2 = ['Trendy Dresses', 'Stylish Blouses & More...'];

export function HeroSection({ onShopNow }: HeroSectionProps) {
  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[#EEDDBB] bg-gradient-to-br from-[#FFF9EC] via-[#FBF0D9] to-[#F6E2BE]"
    >
      <div className="pointer-events-none absolute -top-20 -left-20 h-64 w-64 rounded-full bg-[#F3C64F]/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 -bottom-20 h-64 w-64 rounded-full bg-[#C2185B]/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-3 py-5 sm:px-6 lg:py-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          {/* Official Store Banner Image */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-2xl border-2 border-[#D4AF37] bg-white shadow-xl">
              <img
                src="/images/banner.jpg"
                alt="Brundavan Fashions — Chowrastha Warangal & Hanamkonda"
                className="h-auto w-full object-cover"
              />
            </div>
          </div>

          {/* Center/Right Brand Content */}
          <div className="flex flex-col items-center text-center lg:col-span-6">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#4A0E5C] px-3.5 py-1 text-xs font-bold text-[#FFE082] ring-1 ring-[#D4AF37]">
              <Crown className="h-3.5 w-3.5 fill-[#F3C64F] text-[#F3C64F]" />
              Big Wholesale Retail &bull; 50K+ Followers
            </div>

            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#4A0E5C] sm:text-5xl">
              Brundavan Fashions
            </h1>

            <div className="mt-1 flex items-center gap-3">
              <span className="h-[1.5px] w-10 bg-[#8E0E4F] sm:w-16" />
              <span className="font-display text-lg font-semibold tracking-wider text-[#8E0E4F] italic sm:text-2xl">
                Ladies Emporium
              </span>
              <span className="h-[1.5px] w-10 bg-[#8E0E4F] sm:w-16" />
            </div>

            {/* Telugu Tagline Ribbon */}
            <div className="mt-3.5 inline-flex items-center rounded-md bg-gradient-to-r from-[#4A0E5C] via-[#6B1D82] to-[#4A0E5C] px-7 py-2 shadow-md ring-1 ring-[#D4AF37]">
              <p className="font-telugu text-base font-bold tracking-wide text-[#FFE082] sm:text-xl">
                అందం మీది - ఫ్యాషన్ మాది
              </p>
            </div>

            {/* Highlights */}
            <div className="mt-4 space-y-1.5 text-xs font-bold text-[#3C1449] sm:text-sm">
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                {HIGHLIGHTS_ROW_1.map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#C2185B]" />
                    {item}
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
                {HIGHLIGHTS_ROW_2.map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-[#C2185B]" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            {/* CTA */}
            <div className="mt-6">
              <button
                type="button"
                onClick={onShopNow}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8E0E4F] via-[#C2185B] to-[#6B1D82] px-8 py-3.5 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.98]"
              >
                Shop the Latest Collection
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
