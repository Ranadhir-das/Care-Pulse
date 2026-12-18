import React, { useEffect, useRef, useId } from 'react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="cp-dialog"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        if (!isBusy) onCancel();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !isBusy) {
          onCancel();
        }
      }}
    >
      <div className="cp-dialog__body">
        <h2 id={titleId} className="cp-dialog__title">
          {title}
        </h2>
        <p id={descId} className="cp-dialog__message">
          {message}
        </p>
        <div className="cp-dialog__actions">
          <button
            type="button"
            className="cp-btn cp-btn--secondary"
            onClick={onCancel}
            disabled={isBusy}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`cp-btn ${variant === 'danger' ? 'cp-btn--danger' : 'cp-btn--primary'}`}
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? 'Processing…' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
