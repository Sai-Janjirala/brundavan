import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { onServerWakingChange } from '../../lib/api';

/**
 * Shows only when an API request has been in flight for a few seconds
 * (Render free-tier cold start). Clears automatically once responses settle.
 */
export function ServerWakingBanner() {
  const [waking, setWaking] = useState(false);

  useEffect(() => onServerWakingChange(setWaking), []);

  if (!waking) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-plum-950 px-4 py-2 text-center text-sm text-cream-50 shadow-md"
    >
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      <span>Waking up store server… (~30–50s on first visit)</span>
    </div>
  );
}
