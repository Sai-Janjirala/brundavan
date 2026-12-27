export const IMAGE_URL_PATTERN = /^(https?:\/\/|\/)\S+$/i;
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

const ISO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export const toNumeric = (value) => {
  if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) {
    return Number(value);
  }
  return value;
};

export const toBooleanValue = (value) => {
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  return value;
};

export function isValidDateValue(value) {
  if (value instanceof Date) return !Number.isNaN(value.getTime());
  if (typeof value !== 'string') return false;
  const raw = value.trim();
  if (!raw || !ISO_DATE_PATTERN.test(raw)) return false;
  return !Number.isNaN(Date.parse(raw));
}
