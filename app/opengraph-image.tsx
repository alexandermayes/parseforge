import { SITE_ICONS, SiteCard } from "./og/cards";
import { loadIcons, OG_SIZE, renderCard } from "./og/kit";

export const alt = "ParseForge, the WoW Forever and Classic log analyzer";
export const size = OG_SIZE;
export const contentType = "image/png";

// Drawn at build time, with icons from Wowhead. Once a day it's drawn again, so a build
// that couldn't reach them doesn't leave its slots empty until the next one.
export const revalidate = 86400;

export default async function OGImage() {
  return renderCard(<SiteCard icons={await loadIcons(SITE_ICONS)} />);
}
