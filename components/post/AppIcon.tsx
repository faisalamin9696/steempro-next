"use client";

import { Image } from "@heroui/image";
import { useCallback, useState } from "react";

/**
 * App badge for posts. The site's own /favicon.ico is requested first; only
 * when that image fails does it switch to the favicon.im mirror, and finally to
 * the local globe if neither can be decoded.
 */
function AppIcon({
  name,
  src,
  fallbackSrc,
  className,
}: {
  name: string;
  src: string;
  fallbackSrc?: string;
  className?: string;
}) {
  const [stage, setStage] = useState<0 | 1 | 2>(0);

  const handleError = useCallback(
    () => setStage((value) => (value === 0 && fallbackSrc ? 1 : 2)),
    [fallbackSrc],
  );

  const currentSrc =
    stage === 0
      ? src
      : stage === 1 && fallbackSrc
        ? fallbackSrc
        : "/globe.svg";

  return (
    <Image
      title={`Posted via ${name}`}
      src={currentSrc}
      alt={name}
      width={14}
      height={14}
      className={className}
      removeWrapper
      onError={handleError}
    />
  );
}

export default AppIcon;
