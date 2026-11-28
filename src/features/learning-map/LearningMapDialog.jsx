import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export function LearningMapDialog({ label, title, closeLabel, eyebrow, variant, onClose, contentKey, children }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    const supportsModal = typeof dialog.showModal === 'function';
    if (supportsModal) dialog.showModal();
    else dialog.setAttribute('open', '');

    closeRef.current?.focus({ preventScroll: true });
    return () => {
      if (supportsModal) dialog.close();
      else dialog.removeAttribute('open');
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="learning-map__modal-container"
      data-variant={variant}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="learning-map__modal-wrapper">
        <div className="learning-map__inspector learning-map__station-modal-card">
          <div className="learning-map__card-header">
            <div className="learning-map__detail-title-wrap">
              <p className="learning-map__eyebrow">{eyebrow}</p>
              <h2 aria-live="polite">{title}</h2>
            </div>
            <button ref={closeRef} type="button" className="learning-map__card-close-btn" aria-label={closeLabel} onClick={onClose}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="learning-map__card-body" key={contentKey}>{children}</div>
        </div>
      </div>
    </dialog>
  );
}
