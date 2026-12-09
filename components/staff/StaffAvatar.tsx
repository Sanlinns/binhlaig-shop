"use client";

import { useState } from "react";
import { UserRound } from "lucide-react";

interface Props {
  name: string;
  imageUrl?: string | null;
  size?: number;
  className?: string;
}

export default function StaffAvatar({
  name,
  imageUrl,
  size = 40,
  className = "",
}: Props) {
  const [failedUrl, setFailedUrl] =
    useState<string | null>(null);

  const src = imageUrl?.trim();

  const showImage =
    !!src && failedUrl !== src;

  return (
    <div
      style={{
        width: size,
        height: size,
      }}
      className={`
        relative flex shrink-0
        items-center justify-center
        overflow-hidden rounded-full
        bg-blue-500/10 text-blue-500
        ${className}
      `}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() =>
            setFailedUrl(src ?? null)
          }
          className="
            h-full w-full
            object-cover
            object-center
          "
        />
      ) : (
        <UserRound
          size={Math.round(size * 0.5)}
        />
      )}
    </div>
  );
}