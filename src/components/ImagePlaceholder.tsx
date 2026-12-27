import { ImagePlus } from 'lucide-react';

interface ImagePlaceholderProps {
  label?: string;
  sublabel?: string;
  accentHex?: string;
  className?: string;
  compact?: boolean;
  rounded?: 'none' | 'md' | 'xl' | 'full';
}

export function ImagePlaceholder({
  label = 'Product Image',
  sublabel = 'Add Photo Here',
  accentHex,
  className = '',
  compact = false,
  rounded = 'xl',
}: ImagePlaceholderProps) {
  const radiusClass =
    rounded === 'full'
      ? 'rounded-full'
      : rounded === 'md'
        ? 'rounded-md'
        : rounded === 'none'
          ? 'rounded-none'
          : 'rounded-xl';

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden border-2 border-dashed border-[#D8B4E2] bg-gradient-to-br from-[#FBF4FF] via-[#FDF8F0] to-[#F4E6FA] text-center select-none ${radiusClass} ${className}`}
    >
      {/* Subtle corner decorative tint matching saree color when provided */}
      {accentHex && (
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            background: `radial-gradient(circle at 75% 25%, ${accentHex}, transparent 65%)`,
          }}
        />
      )}

      <div
        className={`flex flex-col items-center justify-center ${
          compact ? 'gap-1 p-2' : 'gap-2 p-4'
        }`}
      >
        <div
          className={`flex items-center justify-center rounded-full bg-white/90 text-[#6B1D82] shadow-sm ring-1 ring-[#E9D5F2] ${
            compact ? 'h-8 w-8' : 'h-12 w-12'
          }`}
        >
          <ImagePlus className={compact ? 'h-4 w-4' : 'h-6 w-6'} />
        </div>
        {!compact && (
          <div className="space-y-0.5">
            <p className="text-xs font-semibold tracking-wide text-[#5B106E] uppercase">
              {label}
            </p>
            {sublabel && (
              <p className="text-[11px] text-[#7D5A88]">{sublabel}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
