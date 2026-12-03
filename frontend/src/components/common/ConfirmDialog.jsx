import { useEffect, useId, useRef } from "react";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmVariant = "btn-danger",
  busy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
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

  const handleClose = () => {
    if (open && onCancel) {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="ql-dialog"
      aria-labelledby={titleId}
      onClose={handleClose}
    >
      <div className="ql-dialog-body">
        <h2 id={titleId} className="card-title" style={{ fontSize: "1.15rem" }}>
          {title}
        </h2>
        <p
          className="text-secondary"
          style={{ marginBlockStart: "0.65rem", fontSize: "0.9375rem" }}
        >
          {message}
        </p>
        <div className="ql-dialog-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={busy}
            autoFocus
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${confirmVariant}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
