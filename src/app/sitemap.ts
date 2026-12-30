import type { MetadataRoute } from "next";
import {
  getDistinctCities,
  getDistinctCityTypePairs,
  getAllSlugsPublic,
} from "@/lib/supabase/spaces-seo";
import { TYPE_TO_SLUG_BY_LOCALE } from "@/lib/seo/type-slugs";
import {
  SUPPORTED_LOCALES,
  localizedUrl,
  type SupportedLocale,
} from "@/lib/seo/site";
import type { SpaceType } from "@/lib/schemas/space";

export const dynamic = "force-dynamic"; // always generate fresh sitemap

function encodePathSegment(segment: string): string {
  return encodeURIComponent(segment);
}

function buildLanguageAlternates(
  pathOrMap: string | Record<SupportedLocale, string>,
): Record<string, string> {
  const getPath = (loc: SupportedLocale) =>
    typeof pathOrMap === "string" ? pathOrMap : pathOrMap[loc];
  return {
    ca: localizedUrl("ca", getPath("ca")),
    es: localizedUrl("es", getPath("es")),
    en: localizedUrl("en", getPath("en")),
    "x-default": localizedUrl("ca", getPath("ca")),
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cities, pairs, slugs] = await Promise.all([
    getDistinctCities(),
    getDistinctCityTypePairs(),
    getAllSlugsPublic(),
  ]);

  const entries: MetadataRoute.Sitemap = [];

  const staticPages: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
    priority: number;
  }> = [
    { path: "/", changeFrequency: "daily", priority: 1.0 },
    { path: "/espais", changeFrequency: "daily", priority: 0.8 },
    { path: "/ciutats", changeFrequency: "daily", priority: 0.8 },
    { path: "/ajuda", changeFrequency: "monthly", priority: 0.5 },
    { path: "/contacte", changeFrequency: "monthly", priority: 0.5 },
    { path: "/sitemap", changeFrequency: "weekly", priority: 0.4 },
    { path: "/termes", changeFrequency: "yearly", priority: 0.2 },
    { path: "/privacitat", changeFrequency: "yearly", priority: 0.2 },
  ];

  // Static pages (with hreflang alternates for ca, es, en, x-default)
  for (const page of staticPages) {
    const languages = buildLanguageAlternates(page.path);
    for (const locale of SUPPORTED_LOCALES) {
      entries.push({
        url: localizedUrl(locale, page.path),
        changeFrequency: page.changeFrequency,
        priority: page.priority,
        alternates: { languages },
      });
    }
  }

  // Space detail pages
  for (const slug of slugs) {
    const path = `/espai/${encodePathSegment(slug)}`;
    const languages = buildLanguageAlternates(path);
    for (const locale of SUPPORTED_LOCALES) {
      entries.push({
        url: localizedUrl(locale, path),
        changeFrequency: "weekly",
        priority: 0.8,
        alternates: { languages },
      });
    }
  }

  // City pages
  for (const city of cities) {
    const path = `/${encodePathSegment(city.toLowerCase())}`;
    const languages = buildLanguageAlternates(path);
    for (const locale of SUPPORTED_LOCALES) {
      entries.push({
        url: localizedUrl(locale, path),
        changeFrequency: "daily",
        priority: 0.9,
        alternates: { languages },
      });
    }
  }

  // City+type pages (localized type slugs per language)
  for (const { city, type } of pairs) {
    const citySlug = encodePathSegment(city.toLowerCase());
    const caSlug = TYPE_TO_SLUG_BY_LOCALE.ca?.[type as SpaceType];
    const esSlug = TYPE_TO_SLUG_BY_LOCALE.es?.[type as SpaceType];
    const enSlug = TYPE_TO_SLUG_BY_LOCALE.en?.[type as SpaceType];
    if (!caSlug || !esSlug || !enSlug) continue;

    const pathMap: Record<SupportedLocale, string> = {
      ca: `/${citySlug}/${caSlug}`,
      es: `/${citySlug}/${esSlug}`,
      en: `/${citySlug}/${enSlug}`,
    };
    const languages = buildLanguageAlternates(pathMap);

    for (const locale of SUPPORTED_LOCALES) {
      entries.push({
        url: localizedUrl(locale, pathMap[locale]),
        changeFrequency: "daily",
        priority: 0.85,
        alternates: { languages },
      });
    }
  }

  return entries;
}
