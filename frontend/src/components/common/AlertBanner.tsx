import React from 'react';

interface AlertBannerProps {
  message: string | null;
  variant?: 'error' | 'success';
  compact?: boolean;
}

export function AlertBanner({
  message,
  variant = 'error',
  compact = false,
}: AlertBannerProps): React.ReactElement | null {
  if (!message) {
    return null;
  }

  const paddingClass = compact ? 'px-3.5 py-2.5' : 'px-4 py-3';
  const styleClass =
    variant === 'success'
      ? 'border-[#2EE59D]/40 bg-[#2EE59D]/15 text-[#2EE59D]'
      : 'border-[#FF5A3C]/40 bg-[#FF5A3C]/15 text-[#FF5A3C]';

  return (
    <div
      role={variant === 'success' ? 'status' : 'alert'}
      className={`rounded-xl border text-sm ${paddingClass} ${styleClass}`}
    >
      {message}
    </div>
  );
}
