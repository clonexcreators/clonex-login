import React from 'react';
import { clsx } from 'clsx';

interface StatusBadgeProps {
  status: 'active' | 'loading' | 'error' | 'success' | 'verified' | 'processing';
  text: string;
  size?: 'sm' | 'md';
  pulse?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  text,
  size = 'md',
  pulse = false,
}) => {
  // Luxury editorial: quiet pills with subtle accent tinting
  const statusClasses = {
    active: "bg-[var(--lux-accent)]/10 text-[var(--lux-accent)]",
    loading: "bg-amber-500/10 text-amber-600",
    error: "bg-red-500/10 text-red-500",
    success: "bg-emerald-500/10 text-emerald-600",
    verified: "bg-[var(--lux-accent)]/10 text-[var(--lux-accent)]",
    processing: "bg-amber-500/10 text-amber-600",
  };

  const sizeClasses = {
    sm: "px-2 py-0.5 text-[10px]",
    md: "px-2.5 py-1 text-xs",
  };

  return (
    <div
      className={clsx(
        "inline-flex items-center gap-1 font-semibold uppercase tracking-wider rounded-full",
        statusClasses[status],
        sizeClasses[size],
        pulse && "animate-pulse"
      )}
    >
      {/* Tiny status dot */}
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60" />
      {text}
    </div>
  );
};
