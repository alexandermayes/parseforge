import Image, { type StaticImageData } from "next/image";
import hammer from "@/app/art/forge-hammer.png";
import { GRADE_ART } from "./GradeStamp";

/** Never drawn wider than 9.5rem, so a phone doesn't fetch the desktop's file. */
const SIZES = "(min-width: 640px) 152px, 72px";

function Art({ src }: { src: StaticImageData }) {
  return (
    <Image src={src} alt="" width={400} height={400} sizes={SIZES} loading="eager" draggable={false} className="w-full" />
  );
}

/** The S as decoration, with the light catching it. A raider's own grade is a `GradeStamp`. */
export function ForgeCoin() {
  return (
    <span aria-hidden className="relative block">
      <Art src={GRADE_ART.S} />
      <span className="forge-glint" />
    </span>
  );
}

/** ParseForge's hammer, from the same smith. Decoration. */
export function ForgeHammer() {
  return (
    <span aria-hidden className="block">
      <Art src={hammer} />
    </span>
  );
}
