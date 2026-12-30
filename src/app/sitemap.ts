import type { MetadataRoute } from "next";
import {
  getDistinctCities,
  getDistinctCityTypePairs,
  getAllSlugsPublic,
} from "@/lib/supabase/spaces-seo";
import { TYPE_TO_SLUG_BY_LOCALE } from "@/lib/seo/type-slugs";
import { CANONICAL_URL } from "@/lib/seo/site";
import type { SpaceType } from "@/lib/schemas/space";

const LOCALES = ["ca", "es", "en"] as const;

export const dynamic = 'force-dynamic'; // always generate fresh sitemap

function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Always emit canonical somespai.app URLs regardless of request host.
  const base = CANONICAL_URL;

  const u = (path: string, locale: string): string => {
    const prefix = locale === "ca" ? "" : `/${locale}`;
    return `${base}${prefix}${path}`;
  };

  const [cities, pairs, slugs] = await Promise.all([
    getDistinctCities(),
    getDistinctCityTypePairs(),
    getAllSlugsPublic(),
  ]);

  const entries: MetadataRoute.Sitemap = [];

  // Static pages
  for (const locale of LOCALES) {
    entries.push({
      url: u("/", locale),
      changeFrequency: "daily",
      priority: 1.0,
    });
    entries.push({
      url: u("/espais", locale),
      changeFrequency: "daily",
      priority: 0.8,
    });
    entries.push({
      url: u("/ciutats", locale),
      changeFrequency: "daily",
      priority: 0.8,
    });
    entries.push({
      url: u("/ajuda", locale),
      changeFrequency: "monthly",
      priority: 0.5,
    });
    entries.push({
      url: u("/sitemap", locale),
      changeFrequency: "weekly",
      priority: 0.4,
    });
  }

  // Space detail pages
  for (const slug of slugs) {
    for (const locale of LOCALES) {
      entries.push({
        url: u(`/espai/${encodePathSegment(slug)}`, locale),
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
  }

  // City pages
  for (const city of cities) {
    const citySlug = encodePathSegment(city.toLowerCase());
    for (const locale of LOCALES) {
      entries.push({
        url: u(`/${citySlug}`, locale),
        changeFrequency: "daily",
        priority: 0.9,
      });
    }
  }

  // City+type pages
  for (const { city, type } of pairs) {
    const citySlug = encodePathSegment(city.toLowerCase());
    for (const locale of LOCALES) {
      const typeSlug = TYPE_TO_SLUG_BY_LOCALE[locale]?.[type as SpaceType];
      if (!typeSlug) continue;
      entries.push({
        url: u(`/${citySlug}/${typeSlug}`, locale),
        changeFrequency: "daily",
        priority: 0.85,
      });
    }
  }

  return entries;
}
