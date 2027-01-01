import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '../lib/utils';

interface BackButtonProps {
  /** Fallback route when user opened this page directly with no prior in-app history */
  fallbackTo?: string;
  /** Accessible label for the button */
  ariaLabel?: string;
  /** Optional text shown beside the arrow inside the button */
  label?: string;
  className?: string;
}

export function BackButton({
  fallbackTo = '/dashboard',
  ariaLabel = 'Kembali ke halaman sebelumnya',
  label,
  className,
}: BackButtonProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    const historyIdx = window.history.state?.idx;
    if (typeof historyIdx === 'number' && historyIdx > 0) {
      navigate(-1);
    } else {
      navigate(fallbackTo, { replace: true });
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 bg-white text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] hover:bg-[#FFE66D] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1A1A]',
        label ? 'min-h-[44px] px-3.5 text-xs font-bold' : 'h-10 w-10 sm:h-11 sm:w-11',
        className
      )}
    >
      <ArrowLeft className="h-4 w-4 shrink-0" />
      {label && <span>{label}</span>}
    </button>
  );
}
