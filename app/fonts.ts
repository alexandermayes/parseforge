import { Archivo } from "next/font/google";

/**
 * The display face: poster lines, panel titles, hero numbers and grade letters.
 *
 * One weight and italic only, which is 16 KB; the full variable file is 100 KB.
 * Each display component puts `displayFont.variable` on its own root, so the
 * font is preloaded on the routes that draw with it and costs the rest nothing.
 */
export const displayFont = Archivo({
  variable: "--font-archivo",
  weight: "800",
  style: "italic",
  subsets: ["latin"],
});
