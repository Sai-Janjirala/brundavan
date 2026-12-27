import { ArrowRight, CheckCircle2, Crown } from 'lucide-react';
import { ImagePlaceholder } from './ImagePlaceholder';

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
      {/* Subtle ornamental corner glows */}
      <div className="pointer-events-none absolute -top-20 -left-20 h-64 w-64 rounded-full bg-[#F3C64F]/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 -bottom-20 h-64 w-64 rounded-full bg-[#C2185B]/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-3 py-5 sm:px-6 lg:py-8">
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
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

            {/* Two-row Highlights matching reference */}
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

            {/* Mobile Model Placeholders */}
            <div className="mt-4 grid w-full max-w-sm grid-cols-2 gap-3 lg:hidden">
              <ImagePlaceholder
                label="Hero Left"
                sublabel="Saree Look 1"
                accentHex="#5B106E"
                className="aspect-[3/4] w-full"
              />
              <ImagePlaceholder
                label="Hero Right"
                sublabel="Saree Look 2"
                accentHex="#0F6B46"
                className="aspect-[3/4] w-full"
              />
            </div>

            {/* CTA */}
            <div className="mt-5 flex flex-col items-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onShopNow}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#8E0E4F] via-[#C2185B] to-[#6B1D82] px-7 py-3 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.98]"
              >
                Shop the Latest Collection
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Right Model + Big Wholesale Retail Crest (Desktop) */}
          <div className="hidden lg:col-span-3 lg:flex lg:items-center lg:gap-3">
            <div className="flex-1">
              <ImagePlaceholder
                label="Hero Model Right"
                sublabel="Emerald Saree Portrait"
                accentHex="#0F6B46"
                className="aspect-[3/4] w-full shadow-md"
              />
            </div>
            <div className="flex w-28 shrink-0 flex-col items-center text-center">
              <Crown className="-mb-1.5 h-6 w-6 fill-[#F3C64F] text-[#B8860B]" />
              <div className="w-full rounded-2xl border-2 border-[#D4AF37] bg-gradient-to-b from-[#5B106E] to-[#3B084A] px-2 py-3 text-white shadow-lg">
                <p className="font-display text-sm leading-tight font-extrabold text-[#FFE082]">
                  Big
                  <br />
                  Wholesale
                  <br />
                  Retail
                </p>
              </div>
              <div className="-mt-2 rounded-lg bg-gradient-to-r from-[#D4AF37] via-[#F3C64F] to-[#D4AF37] px-2 py-1 text-[#3C1449] shadow">
                <p className="text-[11px] leading-tight font-extrabold">
                  50K Followers
                </p>
                <p className="text-[9px] font-bold">(Just 4 Months)</p>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Wholesale + 50K Followers strip */}
        <div className="mt-4 flex items-center justify-center gap-2 lg:hidden">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4A0E5C] px-3.5 py-1 text-xs font-bold text-[#FFE082] ring-1 ring-[#D4AF37]">
            <Crown className="h-3.5 w-3.5 fill-[#F3C64F] text-[#F3C64F]" />
            Big Wholesale Retail
          </span>
          <span className="rounded-full bg-[#F3C64F] px-3 py-1 text-xs font-extrabold text-[#3C1449]">
            50K Followers (4 Months)
          </span>
        </div>
      </div>
    </section>
  );
}
