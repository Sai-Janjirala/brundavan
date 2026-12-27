import { useEffect } from 'react';
import { env } from '../lib/config';

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${env.brandName}` : env.brandName;
  }, [title]);
}
