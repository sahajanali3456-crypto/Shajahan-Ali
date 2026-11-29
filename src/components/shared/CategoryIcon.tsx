import React, { useState } from 'react';
import {
  Apple,
  Coffee,
  Cookie,
  Flame,
  HeartPulse,
  Milk,
  Package,
  ShoppingBasket,
  Sparkles,
  SprayCan,
  Sun,
  Tag,
  Utensils,
  Wheat,
} from 'lucide-react';
import { CategoryIconKey } from '../../types/store';
import { getCategoryTintClass } from '../../utils/categoryLogic';

interface CategoryIconProps {
  iconKey: CategoryIconKey;
  imageUrl?: string;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  active?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<
  NonNullable<CategoryIconProps['size']>,
  { box: string; icon: string }
> = {
  xs: { box: 'w-5 h-5 rounded-md', icon: 'w-3.5 h-3.5' },
  sm: { box: 'w-7 h-7 rounded-lg', icon: 'w-4 h-4' },
  md: { box: 'w-11 h-11 rounded-xl', icon: 'w-5 h-5' },
  lg: { box: 'w-14 h-14 rounded-2xl', icon: 'w-7 h-7' },
};

export function renderCategoryLucideIcon(
  iconKey: CategoryIconKey,
  iconClassName: string
): React.ReactNode {
  switch (iconKey) {
    case 'wheat':
      return <Wheat className={iconClassName} />;
    case 'flame':
      return <Flame className={iconClassName} />;
    case 'coffee':
      return <Coffee className={iconClassName} />;
    case 'cookie':
      return <Cookie className={iconClassName} />;
    case 'milk':
      return <Milk className={iconClassName} />;
    case 'sparkles':
      return <Sparkles className={iconClassName} />;
    case 'spray':
      return <SprayCan className={iconClassName} />;
    case 'heart':
      return <HeartPulse className={iconClassName} />;
    case 'sun':
      return <Sun className={iconClassName} />;
    case 'package':
      return <Package className={iconClassName} />;
    case 'apple':
      return <Apple className={iconClassName} />;
    case 'utensils':
      return <Utensils className={iconClassName} />;
    case 'tag':
      return <Tag className={iconClassName} />;
    case 'shopping-basket':
    default:
      return <ShoppingBasket className={iconClassName} />;
  }
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  iconKey,
  imageUrl,
  alt = '',
  size = 'md',
  active = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const dims = SIZE_CLASSES[size];
  const hasImage = Boolean(imageUrl && imageUrl.trim() && !imgFailed);

  if (hasImage) {
    return (
      <span
        className={`inline-flex items-center justify-center overflow-hidden border shrink-0 bg-white ${
          active ? 'border-white/40' : 'border-slate-200'
        } ${dims.box} ${className}`}
      >
        <img
          src={imageUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

  const tint = active
    ? 'bg-white/15 text-white border-white/25'
    : getCategoryTintClass(iconKey);

  return (
    <span
      className={`inline-flex items-center justify-center border shrink-0 transition-colors ${tint} ${dims.box} ${className}`}
      aria-hidden="true"
    >
      {renderCategoryLucideIcon(iconKey, dims.icon)}
    </span>
  );
};
