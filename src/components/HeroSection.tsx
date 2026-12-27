import { ArrowRight, CheckCircle2, Crown, Sparkles } from 'lucide-react';
import { ImagePlaceholder } from './ImagePlaceholder';

interface HeroSectionProps {
  onShopNow: () => void;
}

const HIGHLIGHTS = [
  'Sarees',
  'Maggam Works',
  'Computer Embroidery Works',
  'Trendy Dresses',
  'Stylish Blouses & More...',
];

export function HeroSection({ onShopNow }: HeroSectionProps) {
  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[#EEDDBB] bg-gradient-to-br from-[#FFF9EE] via-[#FDF2DE] to-[#F7E5C8]"
    >
      {/* Subtle ornamental radial glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#D4AF37]/15 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-3 py-6 sm:px-6 lg:py-10">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          {/* Left Model Image Placeholder (Desktop) */}
          <div className="hidden lg:col-span-3 lg:block">
            <ImagePlaceholder
              label="Hero Model Left"
              sublabel="Purple Saree Portrait"
              accentHex="#5B106E"
              className="aspect-[3/4] w-full shadow-md"
            />
          </div>

          {/* Center Hero Content */}
          <div className="flex flex-col items-center text-center lg:col-span-6">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[#4A0E5C]/10 px-3 py-1 text-xs font-semibold text-[#5B106E]">
              <Sparkles className="h-3.5 w-3.5 text-[#C2185B]" />
              <span>Big Wholesale &amp; Retail Showroom</span>
            </div>

            <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#4A0E5C] sm:text-5xl">
              Brundavan Fashions
            </h1>

            <div className="mt-1.5 flex items-center gap-3">
              <span className="h-[1.5px] w-8 bg-[#C2185B] sm:w-12" />
              <span className="font-display text-base font-semibold tracking-wider text-[#C2185B] italic sm:text-xl">
                Ladies Emporium
              </span>
              <span className="h-[1.5px] w-8 bg-[#C2185B] sm:w-12" />
            </div>

            {/* Telugu Tagline Ribbon */}
            <div className="mt-4 inline-flex items-center rounded-lg bg-gradient-to-r from-[#4A0E5C] via-[#6B1D82] to-[#4A0E5C] px-6 py-2 shadow-md ring-1 ring-[#D4AF37]/60">
              <p className="font-telugu text-base font-bold tracking-wide text-[#FFE082] sm:text-xl">
                అందం మీది - ఫ్యాషన్ మాది
              </p>
            </div>

            {/* Highlights */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-semibold text-[#3C1449] sm:text-sm">
              {HIGHLIGHTS.map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#C2185B]" />
                  {item}
                </span>
              ))}
            </div>

            {/* Mobile Model Placeholders (Side by Side on Mobile) */}
            <div className="mt-5 grid w-full max-w-sm grid-cols-2 gap-3 lg:hidden">
              <ImagePlaceholder
                label="Hero Left"
                sublabel="Saree Look 1"
                accentHex="#5B106E"
                className="aspect-[3/4] w-full"
                compact={false}
              />
              <ImagePlaceholder
                label="Hero Right"
                sublabel="Saree Look 2"
                accentHex="#0F6B46"
                className="aspect-[3/4] w-full"
                compact={false}
              />
            </div>

            {/* CTA + 50K Followers Badge */}
            <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={onShopNow}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8E0E4F] via-[#C2185B] to-[#6B1D82] px-7 py-3.5 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.98] sm:w-auto"
              >
                Shop the Latest Collection
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="inline-flex items-center gap-2.5 rounded-full border border-[#D4AF37] bg-gradient-to-r from-[#4A0E5C] to-[#6B1D82] px-4 py-2 text-left text-white shadow-md">
                <Crown className="h-5 w-5 shrink-0 text-[#F3C64F]" />
                <div className="leading-tight">
                  <p className="text-xs font-bold text-[#F3C64F]">50K+ Followers</p>
                  <p className="text-[10px] text-white/85">In Just 4 Months</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Model Image Placeholder (Desktop) */}
          <div className="hidden lg:col-span-3 lg:block">
            <ImagePlaceholder
              label="Hero Model Right"
              sublabel="Emerald Saree Portrait"
              accentHex="#0F6B46"
              className="aspect-[3/4] w-full shadow-md"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
