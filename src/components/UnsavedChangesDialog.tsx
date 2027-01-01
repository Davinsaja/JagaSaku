import React, { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

interface UnsavedChangesDialogProps {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
  message?: string;
}

export function UnsavedChangesDialog({
  open,
  onStay,
  onLeave,
  message = 'Ada perubahan yang belum disimpan. Kalau pindah halaman sekarang, perubahan tersebut akan hilang.',
}: UnsavedChangesDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onStay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onStay]);

  if (!open) return null;

  return (
    <div
      onClick={onStay}
      className="fixed inset-0 z-[70] bg-neutral-900/60 flex items-center justify-center p-4 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        className="bg-white border-2 border-[#1A1A1A] shadow-[4px_4px_0px_#1A1A1A] max-w-sm w-full p-4 sm:p-5 space-y-4 text-[#1A1A1A] animate-pop-in"
      >
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 bg-[#FFE66D] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] flex items-center justify-center shrink-0">
            <AlertTriangle className="h-5 w-5 text-[#1A1A1A]" />
          </div>
          <div className="min-w-0">
            <h2
              id="unsaved-changes-title"
              className="font-display font-bold text-sm sm:text-base text-[#1A1A1A]"
            >
              Perubahan belum disimpan
            </h2>
            <p className="text-xs font-medium text-stone-600 mt-1 leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onLeave}
            className="min-h-[44px] px-3 bg-[#FF6B6B] text-white border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#ef4444] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer"
          >
            Keluar saja
          </button>
          <button
            type="button"
            onClick={onStay}
            className="min-h-[44px] px-3 bg-[#FFE66D] text-[#1A1A1A] border-2 border-[#1A1A1A] shadow-[2px_2px_0px_#1A1A1A] text-xs font-bold hover:bg-[#ffdf4d] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all cursor-pointer"
          >
            Tetap di sini
          </button>
        </div>
      </div>
    </div>
  );
}
