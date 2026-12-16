import type { MetadataRoute } from 'next';
import { homepage } from '@/lib/publicSite';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: homepage + 'sitemap.xml',
  };
}
