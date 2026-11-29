import React from 'react';
import { LayoutGrid } from 'lucide-react';
import { Lang, ProductCategoryItem } from '../../types/store';
import { CategoryIcon } from './CategoryIcon';

interface CategoryFilterBarProps {
  categories: ProductCategoryItem[];
  selectedCategory: string;
  onSelectCategory: (categoryName: string) => void;
  lang: Lang;
  totalProductCount?: number;
  countsByCategory?: Record<string, number>;
  testIdPrefix?: string;
  compact?: boolean;
}

export const CategoryFilterBar: React.FC<CategoryFilterBarProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  lang,
  totalProductCount,
  countsByCategory,
  testIdPrefix = 'cat-filter',
  compact = false,
}) => {
  const isAllActive = selectedCategory === 'All' || !selectedCategory;

  return (
    <div
      data-testid={`${testIdPrefix}-bar`}
      role="tablist"
      aria-label={lang === 'bn' ? 'পণ্য ক্যাটাগরি ফিল্টার' : 'Product category filter'}
      className="flex items-center gap-2 overflow-x-auto pb-1.5 -mx-1 px-1 scroll-smooth"
    >
      {/* Always-first All Products button */}
      <button
        type="button"
        role="tab"
        aria-selected={isAllActive}
        data-testid={`${testIdPrefix}-all`}
        onClick={() => onSelectCategory('All')}
        className={`inline-flex items-center gap-2 rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs min-h-[36px]' : 'px-3.5 py-2 text-xs sm:text-sm min-h-[42px]'
        } font-bold ${
          isAllActive
            ? 'bg-[#15803D] border-[#15803D] text-white'
            : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
        }`}
      >
        <span
          className={`inline-flex items-center justify-center rounded-md shrink-0 ${
            compact ? 'w-5 h-5' : 'w-6 h-6'
          } ${isAllActive ? 'bg-white/15 text-white' : 'bg-[#F0FDF4] text-[#15803D]'}`}
          aria-hidden="true"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </span>
        <span>{lang === 'bn' ? 'সব পণ্য' : 'All Products'}</span>
        {typeof totalProductCount === 'number' && (
          <span
            className={`font-mono tabular-nums text-[11px] font-semibold ${
              isAllActive ? 'text-emerald-100' : 'text-slate-400'
            }`}
          >
            ({totalProductCount})
          </span>
        )}
      </button>

      {categories.map((cat) => {
        const isActive =
          !isAllActive &&
          (selectedCategory.toLowerCase() === cat.nameEn.toLowerCase() ||
            selectedCategory.toLowerCase() === cat.id.toLowerCase());
        const itemCount =
          countsByCategory?.[cat.id] ?? countsByCategory?.[cat.nameEn];

        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-testid={`${testIdPrefix}-${cat.id}`}
            onClick={() => onSelectCategory(cat.nameEn)}
            className={`inline-flex items-center gap-2 rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              compact ? 'px-3 py-1.5 text-xs min-h-[36px]' : 'px-3.5 py-2 text-xs sm:text-sm min-h-[42px]'
            } font-bold ${
              isActive
                ? 'bg-[#15803D] border-[#15803D] text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300 hover:bg-[#F0FDF4]'
            }`}
          >
            <CategoryIcon
              iconKey={cat.iconKey}
              imageUrl={cat.imageUrl}
              alt={lang === 'bn' ? cat.nameBn : cat.nameEn}
              size="xs"
              active={isActive}
            />
            <span>{lang === 'bn' ? cat.nameBn : cat.nameEn}</span>
            {typeof itemCount === 'number' && (
              <span
                className={`font-mono tabular-nums text-[11px] font-semibold ${
                  isActive ? 'text-emerald-100' : 'text-slate-400'
                }`}
              >
                ({itemCount})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
