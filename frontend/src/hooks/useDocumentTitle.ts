import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { env } from '../lib/config';

const homeTitle = document.title;
const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
const twitterUrl = document.querySelector<HTMLMetaElement>('meta[name="twitter:url"]');
const twitterTitle = document.querySelector<HTMLMetaElement>('meta[name="twitter:title"]');

export function useDocumentTitle(title?: string) {
  const { pathname, search } = useLocation();
  useEffect(() => {
    const pageTitle = title ? `${title} | ${env.brandName}` : homeTitle;
    document.title = pageTitle;
    if (ogTitle) ogTitle.content = pageTitle;
    if (twitterTitle) twitterTitle.content = pageTitle;

    // Keep category and pagination URLs distinct without tracking or sort parameters.
    const url = new URL('https://brundavanfashions.com/');
    url.pathname = pathname.replace(/\/+$/, '') || '/';
    if (url.pathname === '/shop') {
      const params = new URLSearchParams(search);
      const category = params.get('category');
      const page = Number(params.get('page'));
      if (category) url.searchParams.set('category', category);
      if (Number.isSafeInteger(page) && page > 1) url.searchParams.set('page', String(page));
    }
    if (canonical) canonical.href = url.href;
    if (ogUrl) ogUrl.content = url.href;
    if (twitterUrl) twitterUrl.content = url.href;
  }, [title, pathname, search]);
}
