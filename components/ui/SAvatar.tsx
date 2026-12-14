"use client";

import { getResizedAvatar } from "@/utils/image";
import { Avatar, AvatarProps } from "@heroui/avatar";
import Link from "@/components/ui/CustomLink";
import { twMerge } from "tailwind-merge";
import { useMemo, useState } from "react";
import { getCachedAvatarUrl, setCachedAvatarUrl } from "@/utils/avatarCache";

interface SAvatarProps extends Omit<AvatarProps, "size"> {
  username: string;
  size?: "xxs" | "xs" | "sm" | "md" | "lg" | "xl" | number;
  quality?: "small" | "medium" | "large";
  className?: string;
  showLink?: boolean;
}

const sizeMap = {
  xxs: 20,
  xs: 25,
  sm: 40,
  md: 70,
  lg: 100,
  xl: 160,
} as const;

function SAvatar({
  username,
  size = "sm",
  quality = "small",
  className = "",
  showLink = true,
  ...rest
}: SAvatarProps) {
  const imageSize = typeof size === "number" ? size : sizeMap[size];
  const { onError, src: srcOverride, ...avatarProps } = rest;

  // Track which source failed (not just a boolean) so a new username or
  // quality automatically gets a clean background without a reset effect.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const src = useMemo(() => {
    if (srcOverride) return srcOverride;
    if (!username) return undefined;

    const cacheKey = `${username}:${quality}`;
    const cached = getCachedAvatarUrl(cacheKey);
    if (cached) return cached;

    const url = getResizedAvatar(username, quality);
    setCachedAvatarUrl(cacheKey, url);
    return url;
  }, [username, quality, srcOverride]);

  const hasError = Boolean(src) && failedSrc === src;

  const avatarContent = (
    <Avatar
      name={username}
      showFallback
      className={twMerge(
        className,
        // The initials fallback needs a visible surface; a loaded image still
        // gets a transparent base so transparent PNGs keep looking clean.
        hasError ? "bg-default-200 text-default-700" : "bg-transparent",
      )}
      style={{
        width: imageSize,
        height: imageSize,
        minWidth: imageSize,
        minHeight: imageSize,
      }}
      src={src}
      alt={`${username}'s avatar`}
      radius="md"
      // Intrinsic dimensions keep the layout from shifting while the avatar
      // loads; the CSS size still comes from the style block above.
      imgProps={{
        width: imageSize,
        height: imageSize,
        loading: "lazy",
        decoding: "async",
      }}
      onError={() => {
        onError?.();
        setFailedSrc(src ?? null);
      }}
      {...avatarProps}
    />
  );

  if (!showLink) {
    return avatarContent;
  }

  return (
    <Link href={`/@${username}`} className="inline-block">
      {avatarContent}
    </Link>
  );
}

export default SAvatar;
