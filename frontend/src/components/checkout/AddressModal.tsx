import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { errorMessage, fieldErrorMap } from '../../lib/api';
import { validateAddress } from '../../lib/validation';
import type { AddressFormErrors, AddressFormValues } from '../../lib/validation';
import { Modal, Spinner } from '../common/ui';
import { AddressForm } from './AddressForm';

interface AddressModalProps {
  title: string;
  initialValues: AddressFormValues;
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (values: AddressFormValues) => Promise<void>;
}

export function AddressModal({
  title,
  initialValues,
  submitLabel = 'Save address',
  onClose,
  onSubmit,
}: AddressModalProps) {
  const [form, setForm] = useState<AddressFormValues>(() => ({ ...initialValues }));
  const [errors, setErrors] = useState<AddressFormErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validateAddress(form);
    setErrors(nextErrors);
    setFormError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (error) {
      const map = fieldErrorMap(error);
      if (Object.keys(map).length > 0) {
        setErrors(map as AddressFormErrors);
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={() => {
        if (!submitting) onClose();
      }}
      title={title}
      subtitle="Please ensure your delivery details are accurate."
      size="lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <AddressForm value={form} onChange={setForm} errors={errors} idPrefix="modal-address" />

        <div className="flex flex-col-reverse gap-2 border-t border-plum-900/10 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="btn-outline"
          >
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? <Spinner className="h-4 w-4" /> : null}
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
