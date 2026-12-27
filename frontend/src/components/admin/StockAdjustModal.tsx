import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { errorMessage, fieldErrorMap } from '../../lib/api';
import { adminService } from '../../services/admin.service';
import type { Product, StockAction } from '../../types';
import { FormField, Modal, Spinner } from '../common/ui';

const ACTION_OPTIONS: { value: StockAction; label: string; description: string }[] = [
  { value: 'restock', label: 'Restock', description: 'Add new units to the current stock.' },
  { value: 'adjust', label: 'Adjust', description: 'Add or remove units (use a negative number).' },
  { value: 'set', label: 'Set level', description: 'Overwrite the stock with an exact count.' },
];

export function StockAdjustModal({
  product,
  onClose,
  onAdjusted,
}: {
  product: Product;
  onClose: () => void;
  onAdjusted: (product: Product, message: string) => void;
}) {
  const [action, setAction] = useState<StockAction>('restock');
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setQuantity('');
    setErrors({});
    setFormError('');
  }, [action]);

  const numericQuantity = Number(quantity);
  const hasQuantity = quantity.trim() !== '' && Number.isFinite(numericQuantity);
  const previewAfter =
    hasQuantity && Number.isInteger(numericQuantity)
      ? action === 'set'
        ? numericQuantity
        : product.stock + numericQuantity
      : null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    const nextErrors: Record<string, string> = {};

    if (quantity.trim() === '' || !Number.isInteger(numericQuantity)) {
      nextErrors.quantity = 'Enter a whole number.';
    } else if (action === 'restock' && numericQuantity <= 0) {
      nextErrors.quantity = 'Restock quantity must be greater than zero.';
    } else if (action === 'adjust' && numericQuantity === 0) {
      nextErrors.quantity = 'Adjustment quantity cannot be zero.';
    } else if (action === 'set' && numericQuantity < 0) {
      nextErrors.quantity = 'Stock level cannot be negative.';
    } else if (previewAfter !== null && previewAfter < 0) {
      nextErrors.quantity = `Stock cannot go below zero. Current stock is ${product.stock} unit(s).`;
    } else if (previewAfter !== null && previewAfter === product.stock) {
      nextErrors.quantity = 'Choose a different stock level.';
    }
    if (note.trim().length > 300) {
      nextErrors.note = 'Note cannot exceed 300 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      const result = await adminService.adjustStock(product.id, {
        action,
        quantity: numericQuantity,
        note: note.trim() || undefined,
      });
      onAdjusted(
        result.product,
        `Stock for “${result.product.name}” updated from ${product.stock} to ${result.product.stock} unit(s).`,
      );
    } catch (error) {
      const map = fieldErrorMap(error);
      setErrors(map);
      setFormError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Adjust stock"
      subtitle={product.name}
      size="md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          >
            {formError}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream-100 px-4 py-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-plum-500 uppercase">
              Current stock
            </p>
            <p className="mt-0.5 text-2xl font-bold text-plum-950">{product.stock}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold tracking-wide text-plum-500 uppercase">
              After adjustment
            </p>
            <p
              className={`mt-0.5 text-2xl font-bold ${
                previewAfter !== null && previewAfter < 0 ? 'text-rose-600' : 'text-plum-950'
              }`}
            >
              {previewAfter !== null && Number.isInteger(numericQuantity) ? previewAfter : '—'}
            </p>
          </div>
        </div>

        <fieldset>
          <legend className="label">Action</legend>
          <div className="grid gap-2">
            {ACTION_OPTIONS.map((option) => {
              const active = action === option.value;
              return (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition ${
                    active
                      ? 'border-plum-700 bg-plum-50'
                      : 'border-plum-900/10 bg-white hover:bg-cream-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="stock-action"
                    value={option.value}
                    checked={active}
                    onChange={() => setAction(option.value)}
                    className="mt-0.5 h-4 w-4 accent-plum-800"
                  />
                  <span>
                    <span className="block text-sm font-bold text-plum-950">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-plum-600">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <FormField
          label={action === 'restock' ? 'Units to add' : action === 'adjust' ? 'Change (+/-)' : 'New stock level'}
          htmlFor="stock-quantity"
          error={errors.quantity}
          required
        >
          <input
            id="stock-quantity"
            type="number"
            step="1"
            inputMode="numeric"
            className="input"
            value={quantity}
            onChange={(event) => {
              setQuantity(event.target.value);
              setErrors((prev) => {
                if (!prev.quantity) return prev;
                const next = { ...prev };
                delete next.quantity;
                return next;
              });
            }}
            placeholder={action === 'adjust' ? 'e.g. -2 or 5' : action === 'set' ? 'e.g. 10' : 'e.g. 10'}
          />
        </FormField>

        <FormField
          label="Note"
          htmlFor="stock-note"
          error={errors.note}
          hint="Optional. Shown in the inventory history."
        >
          <textarea
            id="stock-note"
            rows={2}
            maxLength={300}
            className="input resize-y"
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setErrors((prev) => {
                if (!prev.note) return prev;
                const next = { ...prev };
                delete next.note;
                return next;
              });
            }}
            placeholder={
              action === 'restock'
                ? 'e.g. New lot from weaver'
                : action === 'adjust'
                  ? 'e.g. Damaged during handling'
                  : 'e.g. Physical stock count'
            }
          />
        </FormField>

        <div className="flex flex-wrap justify-end gap-2 border-t border-plum-900/10 pt-4">
          <button type="button" className="btn-outline" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? (
              <>
                <Spinner className="h-4 w-4" />
                Updating…
              </>
            ) : (
              'Update stock'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
