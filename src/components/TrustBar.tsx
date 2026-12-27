import { Gift, Headset, RefreshCw, ShieldCheck, Truck } from 'lucide-react';

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: 'Free Shipping',
    subtitle: 'All Over India',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Payments',
    subtitle: '& Safe Shopping',
  },
  {
    icon: RefreshCw,
    title: 'Easy Returns',
    subtitle: '& Exchange',
  },
  {
    icon: Gift,
    title: 'New Store Visiting',
    subtitle: 'Free Gift',
  },
  {
    icon: Headset,
    title: '24×7 Customer',
    subtitle: 'Support',
  },
];

export function TrustBar() {
  return (
    <section className="border-b border-[#EFE3D0] bg-[#FDF8F0] py-4">
      <div className="mx-auto max-w-7xl px-3 sm:px-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {TRUST_ITEMS.map(({ icon: Icon, title, subtitle }) => (
            <div
              key={title}
              className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-2.5 shadow-2xs ring-1 ring-[#EFE3D0]"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F7EEF9] text-[#5B106E]">
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-[#4A0E5C] sm:text-sm">{title}</p>
                <p className="text-[11px] text-[#7D5A88]">{subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
