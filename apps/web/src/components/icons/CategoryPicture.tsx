"use client";

import { categoryPictureUrl } from "@/lib/categoryLook";
import { useCategoryLook } from "./CategoryLookProvider";

// One category picture, from this account's chosen pack where it has the picture, else the app's own
// (lib/categoryLook.ts). Decorative: the category's name is always written beside it.
export function CategoryPicture({ name, size }: { name: string; size: number }) {
  const { pack } = useCategoryLook();
  // eslint-disable-next-line @next/next/no-img-element -- small pre-sized static picture; next/image would add server work
  const src = categoryPictureUrl(name, pack);
  const classic = categoryPictureUrl(name);
  // data-pack lets theme/sarvix.css recolour a pack for dark mode; a pack file that fails to load shows Classic.
  return <img src={src} data-pack={src === classic ? undefined : pack ?? undefined} alt="" width={size} height={size} loading="lazy" decoding="async" className="shrink-0 object-contain"
    onError={(e) => { if (e.currentTarget.src !== new URL(classic, location.href).href) { e.currentTarget.removeAttribute("data-pack"); e.currentTarget.src = classic; } }} />;
}
