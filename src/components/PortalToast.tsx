import React from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../lib/utils';

export interface PortalToastProps {
  children: React.ReactNode;
  className?: string;
}

export function PortalToast({ children, className }: PortalToastProps) {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="region"
      aria-label="Notifikasi Feedback"
      className="fixed bottom-[88px] left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-md sm:w-full z-[90] pointer-events-none transition-all duration-200 animate-pop-in"
    >
      <div className={cn('pointer-events-auto w-full', className)}>
        {children}
      </div>
    </div>,
    document.body
  );
}

export default PortalToast;
