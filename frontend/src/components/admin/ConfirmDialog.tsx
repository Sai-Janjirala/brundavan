import type { ReactNode } from 'react';
import { Modal, Spinner } from '../common/ui';

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Confirm',
  loadingLabel = 'Working…',
  danger = false,
  loading = false,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  loadingLabel?: string;
  danger?: boolean;
  loading?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={() => (loading ? undefined : onClose())} title={title} size="sm">
      <div className="text-sm leading-relaxed text-plum-700">{children}</div>
      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
        >
          {error}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} disabled={loading} className="btn-outline">
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={danger ? 'btn-danger' : 'btn-primary'}
        >
          {loading ? (
            <>
              <Spinner className="h-4 w-4" />
              {loadingLabel}
            </>
          ) : (
            confirmLabel
          )}
        </button>
      </div>
    </Modal>
  );
}
