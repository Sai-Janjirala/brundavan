import type { AddressFormErrors, AddressFormValues } from '../../lib/validation';
import { normalizePhoneInput, normalizePincodeInput } from '../../lib/validation';
import { FormField } from '../common/ui';

interface AddressFormProps {
  value: AddressFormValues;
  onChange: (next: AddressFormValues) => void;
  errors?: AddressFormErrors;
  idPrefix?: string;
}

export function AddressForm({
  value,
  onChange,
  errors = {},
  idPrefix = 'address',
}: AddressFormProps) {
  const update = <K extends keyof AddressFormValues>(key: K, next: AddressFormValues[K]) => {
    onChange({ ...value, [key]: next });
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        label="Full name"
        htmlFor={`${idPrefix}-full-name`}
        error={errors.fullName}
        required
      >
        <input
          id={`${idPrefix}-full-name`}
          type="text"
          autoComplete="name"
          value={value.fullName}
          onChange={(event) => update('fullName', event.target.value)}
          className="input"
          placeholder="Name of the recipient"
          aria-invalid={Boolean(errors.fullName)}
        />
      </FormField>

      <FormField
        label="Mobile number"
        htmlFor={`${idPrefix}-phone`}
        error={errors.phone}
        hint="10-digit number for delivery updates."
        required
      >
        <input
          id={`${idPrefix}-phone`}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          value={value.phone}
          onChange={(event) => update('phone', normalizePhoneInput(event.target.value))}
          className="input"
          placeholder="98765 43210"
          aria-invalid={Boolean(errors.phone)}
        />
      </FormField>

      <FormField
        label="House / flat, street"
        htmlFor={`${idPrefix}-line1`}
        error={errors.line1}
        className="sm:col-span-2"
        required
      >
        <input
          id={`${idPrefix}-line1`}
          type="text"
          autoComplete="address-line1"
          value={value.line1}
          onChange={(event) => update('line1', event.target.value)}
          className="input"
          placeholder="House number, building, street"
          aria-invalid={Boolean(errors.line1)}
        />
      </FormField>

      <FormField
        label="Area / locality"
        htmlFor={`${idPrefix}-line2`}
        error={errors.line2}
      >
        <input
          id={`${idPrefix}-line2`}
          type="text"
          autoComplete="address-line2"
          value={value.line2}
          onChange={(event) => update('line2', event.target.value)}
          className="input"
          placeholder="Area, colony (optional)"
          aria-invalid={Boolean(errors.line2)}
        />
      </FormField>

      <FormField label="Landmark" htmlFor={`${idPrefix}-landmark`} error={errors.landmark}>
        <input
          id={`${idPrefix}-landmark`}
          type="text"
          value={value.landmark}
          onChange={(event) => update('landmark', event.target.value)}
          className="input"
          placeholder="Near temple, school… (optional)"
          aria-invalid={Boolean(errors.landmark)}
        />
      </FormField>

      <FormField label="City / town" htmlFor={`${idPrefix}-city`} error={errors.city} required>
        <input
          id={`${idPrefix}-city`}
          type="text"
          autoComplete="address-level2"
          value={value.city}
          onChange={(event) => update('city', event.target.value)}
          className="input"
          placeholder="e.g. Warangal"
          aria-invalid={Boolean(errors.city)}
        />
      </FormField>

      <FormField label="State" htmlFor={`${idPrefix}-state`} error={errors.state} required>
        <input
          id={`${idPrefix}-state`}
          type="text"
          autoComplete="address-level1"
          value={value.state}
          onChange={(event) => update('state', event.target.value)}
          className="input"
          placeholder="e.g. Telangana"
          aria-invalid={Boolean(errors.state)}
        />
      </FormField>

      <FormField
        label="Pincode"
        htmlFor={`${idPrefix}-pincode`}
        error={errors.pincode}
        required
      >
        <input
          id={`${idPrefix}-pincode`}
          type="text"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          value={value.pincode}
          onChange={(event) => update('pincode', normalizePincodeInput(event.target.value))}
          className="input"
          placeholder="6-digit pincode"
          aria-invalid={Boolean(errors.pincode)}
        />
      </FormField>

      <FormField
        label="Save as"
        htmlFor={`${idPrefix}-label`}
        error={errors.label}
        hint="Home, Work, Parents' place…"
      >
        <input
          id={`${idPrefix}-label`}
          type="text"
          value={value.label}
          onChange={(event) => update('label', event.target.value)}
          className="input"
          placeholder="Home"
          maxLength={30}
          aria-invalid={Boolean(errors.label)}
        />
      </FormField>
    </div>
  );
}
