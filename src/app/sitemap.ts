import type { MetadataRoute } from 'next';
import { homepage } from '@/lib/publicSite';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: homepage }];
}
