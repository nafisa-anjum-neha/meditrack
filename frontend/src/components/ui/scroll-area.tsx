import type { HTMLAttributes } from "react";
import { cn } from "../../lib/utils";

/**
 * Lightweight scroll area (no Radix dependency): overflow container with
 * consistently styled thin scrollbars.
 */
export function ScrollArea({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("mt-scroll relative overflow-y-auto overflow-x-hidden", className)}
      {...props}
    >
      {children}
    </div>
  );
}
