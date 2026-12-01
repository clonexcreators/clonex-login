import React from 'react';

interface StickerCardProps {
  children: React.ReactNode;
  variant?: 'default' | 'research-panel' | 'verification-card' | 'error-card' | 'success-card';
  className?: string;
  onClick?: () => void;
  hover?: boolean;
}

export const StickerCard: React.FC<StickerCardProps> = ({
  children,
  variant = 'default',
  className = '',
  onClick,
  hover = false
}) => {
  const getVariantClasses = () => {
    switch (variant) {
      case 'research-panel':
        return 'bg-[var(--lux-accent-soft,rgba(93,163,255,0.08))] border-[var(--lux-border)] shadow-sm';
      case 'verification-card':
        return 'bg-[var(--lux-accent-soft,rgba(93,163,255,0.08))] border-[var(--lux-border)] shadow-sm';
      case 'error-card':
        return 'bg-[var(--lux-accent-soft,rgba(93,163,255,0.08))] border-[var(--lux-border)] shadow-sm';
      case 'success-card':
        return 'bg-[var(--lux-accent-soft,rgba(93,163,255,0.08))] border-[var(--lux-border)] shadow-sm';
      default:
        return 'bg-[var(--lux-surface)] border-[var(--lux-border)] shadow-sm';
    }
  };

  const baseClasses = `
    rounded-2xl border p-6 shadow-sm
    ${getVariantClasses()}
    ${hover || onClick ? 'transform transition-all duration-200 hover:scale-[1.02] hover:shadow-md cursor-pointer' : ''}
    ${onClick ? 'active:scale-[0.98]' : ''}
    ${className}
  `;

  if (onClick) {
    return (
      <div className={baseClasses} onClick={onClick}>
        {children}
      </div>
    );
  }

  return (
    <div className={baseClasses}>
      {children}
    </div>
  );
};