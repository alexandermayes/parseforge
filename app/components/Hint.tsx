"use client";

import { useId, useState, type ReactNode } from "react";
import { Info } from "lucide-react";
import { Popover } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * An explanation that stays out of the way until someone wants it: on hover,
 * on keyboard focus, or on a tap. For what helps but isn't needed to act; a
 * missing enchant or a failed load never goes in here.
 */
export default function Hint({
  label,
  className,
  children,
}: {
  /** What it explains, for screen readers: "About this score". */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const textId = useId();

  return (
    <Popover.Root
      open={hovered || pinned}
      onOpenChange={(open) => {
        if (open) return;
        setHovered(false);
        setPinned(false);
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-describedby={textId}
          onClick={(e) => {
            // Hover already opened it, so a click keeps it open instead of
            // closing what someone is reading.
            e.preventDefault();
            setPinned(!pinned);
            if (pinned) setHovered(false);
          }}
          onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHovered(true)}
          onBlur={() => setHovered(false)}
          className={cn(
            "-my-1 inline-flex size-6 shrink-0 cursor-help items-center justify-center rounded-sm align-middle text-muted-foreground hover:text-foreground",
            className,
          )}
        >
          <Info aria-hidden className="size-3.5" />
        </button>
      </Popover.Trigger>
      {/* Read out with the button, whether or not it is open. */}
      <span id={textId} hidden>
        {children}
      </span>
      <Popover.Portal>
        <Popover.Content
          aria-hidden
          side="top"
          sideOffset={4}
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          className="pointer-events-none z-[70] max-w-72 rounded-md border border-border bg-popover px-3 py-2 text-sm leading-relaxed font-normal text-popover-foreground shadow-md"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
