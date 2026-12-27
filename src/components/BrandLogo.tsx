export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      {/* Lotus + B Emblem */}
      <div
        className={`relative flex shrink-0 items-center justify-center ${
          compact ? 'h-10 w-10' : 'h-12 w-12 sm:h-14 sm:w-14'
        }`}
      >
        <svg
          viewBox="0 0 80 80"
          className="h-full w-full drop-shadow-sm"
          aria-hidden="true"
        >
          {/* Outer Lotus Petals */}
          <path
            d="M40 8 C48 20, 52 32, 40 46 C28 32, 32 20, 40 8 Z"
            fill="#6B1D82"
            stroke="#D4AF37"
            strokeWidth="1.5"
          />
          <path
            d="M40 46 C25 36, 14 28, 12 16 C24 18, 34 28, 40 46 Z"
            fill="#8E24AA"
            stroke="#D4AF37"
            strokeWidth="1.5"
          />
          <path
            d="M40 46 C55 36, 66 28, 68 16 C56 18, 46 28, 40 46 Z"
            fill="#8E24AA"
            stroke="#D4AF37"
            strokeWidth="1.5"
          />
          <path
            d="M40 50 C22 50, 10 44, 6 34 C18 32, 30 38, 40 50 Z"
            fill="#5B106E"
            stroke="#D4AF37"
            strokeWidth="1.2"
          />
          <path
            d="M40 50 C58 50, 70 44, 74 34 C62 32, 50 38, 40 50 Z"
            fill="#5B106E"
            stroke="#D4AF37"
            strokeWidth="1.2"
          />
          {/* Inner Shield / Crest */}
          <circle
            cx="40"
            cy="46"
            r="17"
            fill="#4A0E5C"
            stroke="#F3C64F"
            strokeWidth="2.2"
          />
          <text
            x="40"
            y="53"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="21"
            fontWeight="700"
            fontFamily="Playfair Display, Georgia, serif"
          >
            B
          </text>
        </svg>
      </div>

      {/* Wordmark */}
      <div className="leading-none">
        <div className="flex items-center gap-1">
          <span
            className={`font-display font-bold tracking-tight text-[#4A0E5C] ${
              compact ? 'text-lg' : 'text-xl sm:text-2xl lg:text-3xl'
            }`}
          >
            Brundavan Fashions
          </span>
        </div>
        <div className="mt-0.5 flex items-center gap-2">
          <span className="hidden h-[1px] w-4 bg-[#C2185B] sm:inline-block" />
          <span
            className={`font-semibold tracking-widest text-[#C2185B] uppercase ${
              compact ? 'text-[9px]' : 'text-[10px] sm:text-xs'
            }`}
          >
            Ladies Emporium
          </span>
          <span className="hidden h-[1px] w-4 bg-[#C2185B] sm:inline-block" />
        </div>
      </div>
    </div>
  );
}
