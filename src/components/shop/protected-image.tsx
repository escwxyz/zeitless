import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

/**
 * An image visitors can't save by right-clicking, pressing on it or dragging it: a transparent
 * layer lies on top. The image itself ignores the pointer, as some browsers look for one below
 * the layer. Clicks still reach the link or button around it.
 *
 * `frameClassName` sizes and places the frame, `className` styles the image inside it.
 */
export function ProtectedImage({
  alt,
  className,
  frameClassName = "size-full",
  ...image
}: ComponentProps<"img"> & { alt: string; frameClassName?: string }) {
  return (
    <span
      className={cn(
        "photo-frame relative block after:absolute after:inset-0 after:content-['']",
        frameClassName
      )}
    >
      <img
        {...image}
        alt={alt}
        className={cn("pointer-events-none", className)}
      />
    </span>
  );
}
