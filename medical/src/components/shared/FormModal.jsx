import React, { useEffect, useRef, useId } from 'react';
import { X } from 'lucide-react';

export default function FormModal({
  open,
  title,
  subtitle = '',
  onClose,
  wide = true,
  children,
}) {
  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isPointerOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const handlePointerDown = (e) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    pressedOutsideRef.current = isPointerOutside(e, dialog);
  };

  const handlePointerUp = (e) => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    if (pressedOutsideRef.current && isPointerOutside(e, dialog)) {
      onClose?.();
    }
    pressedOutsideRef.current = false;
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      className={`cp-dialog cp-dialog--form ${wide ? 'cp-dialog--wide' : ''}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      onClose={() => {
        if (open) onClose?.();
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      {open && (
        <div className="cp-dialog__shell">
          <div className="cp-dialog__sticky-head">
            <div>
              <h2 id={titleId} className="cp-dialog__title" style={{ fontSize: '20px', margin: 0 }}>
                {title}
              </h2>
              {subtitle && (
                <p className="cp-muted" style={{ margin: '4px 0 0', fontSize: '13.5px' }}>
                  {subtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              className="cp-icon-btn"
              onClick={onClose}
              aria-label={`Close ${title}`}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="cp-dialog__scroll-body">{children}</div>
        </div>
      )}
    </dialog>
  );
}
