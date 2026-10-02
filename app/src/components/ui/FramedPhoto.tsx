"use client";

import { useEffect, useRef, useState } from "react";
import { layout, parsePhoto, type Frame } from "@/lib/photoFrame";

// A photo in a round frame, zoomed and positioned as saved (see lib/photoFrame.ts). `frame` overrides the one in
// the URL (used live while adjusting). Size and ring come from className.
export function FramedPhoto({ url, frame, className = "", alt = "", onError }: { url: string; frame?: Frame; className?: string; alt?: string; onError?: () => void }) {
  const parsed = parsePhoto(url);
  const [aspect, setAspect] = useState(1);
  const img = useRef<HTMLImageElement>(null);
  const measure = () => { const i = img.current; if (i?.naturalWidth && i.naturalHeight) setAspect(i.naturalWidth / i.naturalHeight); };
  // A server-rendered image can finish loading before React attaches onLoad, so also measure on mount.
  useEffect(() => { if (img.current?.complete) measure(); }, [parsed.src]);
  const box = layout(aspect, frame ?? parsed.frame);
  return (
    <span className={`relative block shrink-0 overflow-hidden rounded-full bg-surface-muted ${className}`}>
      <img ref={img} src={parsed.src} alt={alt} draggable={false} onError={onError} onLoad={measure}
        className="pointer-events-none absolute max-w-none select-none"
        style={{ width: `${box.w}%`, height: `${box.h}%`, left: `${box.left}%`, top: `${box.top}%` }} />
    </span>
  );
}
