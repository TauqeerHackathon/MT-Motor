import { useEffect } from 'react';
import { useApp } from '../context/AppContext';

interface SeoHeadProps {
  title: string;
  description: string;
  noIndex?: boolean;
  structuredData?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function SeoHead({ title, description, noIndex, structuredData }: SeoHeadProps) {
  const { cms, demoMode, siteSettings } = useApp();

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = title;

    const setMeta = (attr: 'name' | 'property', key: string, value: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:url', window.location.origin + window.location.pathname);
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);

    const shouldNoIndex = Boolean(noIndex || demoMode || !cms.allowPublicIndexing);
    setMeta('name', 'robots', shouldNoIndex ? 'noindex, nofollow' : 'index, follow');

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = window.location.origin + window.location.pathname;

    // AutoDealer + Organization base schema (no fabricated reviews or offers)
    const baseDealerSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'AutoDealer',
      name: siteSettings.businessName,
      alternateName: siteSettings.alternativeBusinessName,
      telephone: siteSettings.phone,
      email: siteSettings.email,
      priceRange: '₹₹',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Shop No. 34, Ground Floor, Aarohi Complex, Sector H, Purania, Aliganj',
        addressLocality: 'Lucknow',
        addressRegion: 'Uttar Pradesh',
        postalCode: '226024',
        addressCountry: 'IN',
      },
      sameAs: [
        siteSettings.socialLinks.instagramUrl,
        siteSettings.socialLinks.olxProfileUrl,
        siteSettings.socialLinks.carwaleProfileUrl,
      ].filter(Boolean),
    };

    const payload = structuredData
      ? Array.isArray(structuredData)
        ? [baseDealerSchema, ...structuredData]
        : [baseDealerSchema, structuredData]
      : [baseDealerSchema];

    const scriptId = 'mtmotors-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(payload);
  }, [title, description, noIndex, demoMode, cms.allowPublicIndexing, siteSettings, structuredData]);

  return null;
}
