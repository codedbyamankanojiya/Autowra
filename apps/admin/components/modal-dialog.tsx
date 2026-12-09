'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  closeOnBackdropClick?: boolean;
  children: React.ReactNode;
}

/**
 * Native top-layer modal built on `<dialog>` and `showModal()`.
 * Relies on browser focus containment, Esc/back-gesture dismissal, and ::backdrop
 * instead of custom ARIA modal/focus-trap shims.
 */
export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  closeOnBackdropClick = true,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) {
    return null;
  }

  const isPointerOutside = (e: React.PointerEvent<HTMLDialogElement>): boolean => {
    const rect = e.currentTarget.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        pressedOutsideRef.current = closeOnBackdropClick && isPointerOutside(e);
      }}
      onPointerUp={(e) => {
        if (closeOnBackdropClick && pressedOutsideRef.current && isPointerOutside(e)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidthClass} rounded-2xl bg-white p-0 text-slate-900 shadow-2xl border border-slate-200 backdrop:bg-slate-950/55 backdrop:backdrop-blur-xs open:flex open:flex-col max-h-[90vh] overflow-hidden`}
    >
      <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4 shrink-0">
        <div>
          <h1 id={titleId} className="text-lg font-bold text-slate-900 leading-snug">
            {title}
          </h1>
          {subtitle ? <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-6 overflow-y-auto">{children}</div>
    </dialog>
  );
}
