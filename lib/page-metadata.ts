import type { Metadata } from "next";

const ORIGIN = "https://parseforge.gg";

const SHARE_IMAGE = {
  url: `${ORIGIN}/opengraph-image`,
  width: 1200,
  height: 630,
  alt: "ParseForge, the WoW Forever and Classic log analyzer",
};

/**
 * Metadata for a static page. Next.js replaces a parent's `openGraph` object
 * rather than merging into it, so a page that sets only its own title and URL
 * loses the share image; this puts the whole set in one place.
 */
export function pageMetadata({
  title,
  description,
  path,
  shareTitle = `${title} | ParseForge`,
  shareDescription = description,
}: {
  /** The root layout appends " | ParseForge", so keep it under about 47 characters. */
  title: string;
  description: string;
  /** Site path, starting with a slash. Becomes the canonical URL. */
  path: string;
  shareTitle?: string;
  shareDescription?: string;
}): Metadata {
  const url = `${ORIGIN}${path}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "ParseForge",
      locale: "en_US",
      title: shareTitle,
      description: shareDescription,
      url,
      images: [SHARE_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description: shareDescription,
      images: [SHARE_IMAGE.url],
    },
  };
}
