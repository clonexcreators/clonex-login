import React from 'react';

interface StickerButtonProps {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  loading?: boolean;
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit' | 'reset';
}

export const StickerButton: React.FC<StickerButtonProps> = ({
  children,
  onClick,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button'
}) => {
  const getVariantClasses = () => {
    switch (variant) {
      case 'primary':
        return 'bg-[var(--lux-accent)] text-[var(--lux-accent-contrast,#fff)] border-transparent hover:brightness-110 shadow-sm';
      case 'secondary':
        return 'bg-[var(--lux-surface)] text-[var(--lux-text)] border-[var(--lux-border)] hover:border-[var(--lux-border-hover)] shadow-sm';
      case 'danger':
        return 'bg-red-500 text-white border-transparent hover:brightness-110 shadow-sm';
      case 'ghost':
        return 'bg-transparent text-[var(--lux-text-muted)] border-[var(--lux-border)] hover:bg-[var(--lux-surface)]';
      default:
        return 'bg-[var(--lux-surface)] text-[var(--lux-text-muted)] border-[var(--lux-border)]';
    }
  };

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return 'px-4 py-2 text-sm';
      case 'md':
        return 'px-6 py-3 text-base';
      case 'lg':
        return 'px-8 py-4 text-lg';
      case 'xl':
        return 'px-10 py-5 text-xl';
      default:
        return 'px-6 py-3 text-base';
    }
  };

  const LoadingSpinner = () => (
    <div className="flex items-center justify-center">
      <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin mr-2"></div>
      <span>LOADING...</span>
    </div>
  );

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`
        ${getVariantClasses()}
        ${getSizeClasses()}
        font-semibold uppercase tracking-wider rounded-2xl border
        transform transition-all duration-200
        hover:scale-105 active:scale-95
        shadow-sm hover:shadow-md
        disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
        focus:outline-none focus:ring-2 focus:ring-[var(--lux-accent)]/30
        ${className}
      `}
    >
      {loading ? <LoadingSpinner /> : children}
    </button>
  );
};