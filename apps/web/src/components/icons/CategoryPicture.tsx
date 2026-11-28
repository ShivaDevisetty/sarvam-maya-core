"use client";

import { categoryPictureUrl } from "@/lib/categoryLook";
import { useCategoryLook } from "./CategoryLookProvider";

// One category picture, from this account's chosen pack where it has the picture, else the app's own
// (lib/categoryLook.ts). Decorative: the category's name is always written beside it.
export function CategoryPicture({ name, size }: { name: string; size: number }) {
  const { pack } = useCategoryLook();
  // eslint-disable-next-line @next/next/no-img-element -- small pre-sized static picture; next/image would add server work
  return <img src={categoryPictureUrl(name, pack)} alt="" width={size} height={size} loading="lazy" decoding="async" className="shrink-0 object-contain" />;
}
