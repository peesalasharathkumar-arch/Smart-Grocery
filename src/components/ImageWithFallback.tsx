import { useState } from 'react';
import {
  Apple,
  Coffee,
  Cookie,
  Croissant,
  Leaf,
  Milk,
  Package,
  Sparkles,
  Store,
  Wheat,
} from 'lucide-react';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  categorySlug?: string;
  label?: string;
  className?: string;
  kind?: 'product' | 'shop' | 'hero';
}

const CATEGORY_VISUAL: Record<string, { bg: string; iconColor: string; Icon: typeof Package }> = {
  vegetables: { bg: 'from-[#EAF5EC] to-[#D8ECD9]', iconColor: 'text-[#2E7D32]', Icon: Leaf },
  fruits: { bg: 'from-[#FEF3E6] to-[#FDE2C4]', iconColor: 'text-[#B45309]', Icon: Apple },
  dairy: { bg: 'from-[#EFF6FB] to-[#DCEBF6]', iconColor: 'text-[#0369A1]', Icon: Milk },
  'rice-grains': { bg: 'from-[#FAF4E8] to-[#EFE2C6]', iconColor: 'text-[#92400E]', Icon: Wheat },
  'cooking-essentials': { bg: 'from-[#FAF5E4] to-[#F2E5BC]', iconColor: 'text-[#A16207]', Icon: Package },
  bakery: { bg: 'from-[#FDF2EA] to-[#F7DEC8]', iconColor: 'text-[#9A3412]', Icon: Croissant },
  snacks: { bg: 'from-[#FFF4ED] to-[#FDE0CE]', iconColor: 'text-[#C2410C]', Icon: Cookie },
  beverages: { bg: 'from-[#ECF8F6] to-[#D0ECE7]', iconColor: 'text-[#0F766E]', Icon: Coffee },
  'personal-care': { bg: 'from-[#F1F2FB] to-[#E0E2F7]', iconColor: 'text-[#4338CA]', Icon: Sparkles },
  household: { bg: 'from-[#F1F4F7] to-[#E2E7EC]', iconColor: 'text-[#334155]', Icon: Package },
};

export function ImageWithFallback({
  src,
  alt,
  categorySlug,
  label,
  className = '',
  kind = 'product',
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
        loading={kind === 'hero' ? 'eager' : 'lazy'}
      />
    );
  }

  const preset =
    kind === 'shop'
      ? { bg: 'from-[#E8F5E9] to-[#D4EBD6]', iconColor: 'text-[#2E7D32]', Icon: Store }
      : CATEGORY_VISUAL[categorySlug || ''] || {
          bg: 'from-[#F0F4F0] to-[#E2EAE2]',
          iconColor: 'text-[#2E7D32]',
          Icon: Package,
        };
  const Icon = preset.Icon;

  return (
    <div
      className={`bg-gradient-to-br ${preset.bg} flex flex-col items-center justify-center p-4 text-center ${className}`}
      role="img"
      aria-label={alt}
    >
      <Icon className={`w-10 h-10 ${preset.iconColor} opacity-80`} strokeWidth={1.5} />
      {label && (
        <span className="mt-2 text-xs font-medium text-[#374037] line-clamp-2 max-w-[14ch]">
          {label}
        </span>
      )}
    </div>
  );
}
