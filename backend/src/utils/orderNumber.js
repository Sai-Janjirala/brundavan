import crypto from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateOrderNumber(prefix = 'BRD') {
  const now = new Date();
  const year = String(now.getFullYear()).slice(-2);
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += ALPHABET[crypto.randomInt(ALPHABET.length)];
  }

  return `${prefix}-${year}${month}${day}-${suffix}`;
}
