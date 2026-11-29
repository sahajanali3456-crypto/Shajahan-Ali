import React from 'react';

interface StoreLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  className?: string;
}

export const StoreLogo: React.FC<StoreLogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
}) => {
  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-9 h-9',
    lg: 'w-12 h-12',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink ${className}`}>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className={`${iconSizes[size]} shrink-0 rounded-lg`}
      >
        <rect width="64" height="64" rx="14" fill="#15803D" />
        <path d="M12 24L16 14H48L52 24H12Z" fill="#F0FDF4" />
        <path d="M12 24C12 27.3 14.7 30 18 30C21.3 30 24 27.3 24 24H12Z" fill="#EA580C" />
        <path d="M24 24C24 27.3 26.7 30 30 30C33.3 30 36 27.3 36 24H24Z" fill="#FFFFFF" />
        <path d="M36 24C36 27.3 38.7 30 42 30C45.3 30 48 27.3 48 24H36Z" fill="#EA580C" />
        <path d="M48 24C48 27.3 50 30 52 28V24H48Z" fill="#FFFFFF" />
        <rect x="16" y="30" width="32" height="22" rx="3" fill="#FFFFFF" />
        <rect x="20" y="36" width="10" height="16" rx="1.5" fill="#15803D" />
        <rect x="33" y="36" width="11" height="10" rx="1.5" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.5" />
      </svg>
      {showText && (
        <span className="font-extrabold tracking-tight text-[#14532D] whitespace-nowrap text-[10px] sm:text-base lg:text-lg leading-none truncate max-w-[140px] sm:max-w-none">
          SHAJAHAN MINI SUPER STORE
        </span>
      )}
    </span>
  );
};
