"use client";

import { FoodIcon } from "@/components/Icons";

interface ProductThumbProps {
  src?: string | null;
  alt: string;
  className: string;
}

export function ProductThumb({ src, alt, className }: ProductThumbProps) {
  const cleanSrc = src?.trim() ?? "";

  if (!cleanSrc) {
    return (
      <div
        className={className}
        role="img"
        aria-label={alt}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--bg-subtle)",
          color: "var(--text-muted)",
        }}
      >
        <FoodIcon />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={cleanSrc} alt={alt} className={className} />
  );
}
