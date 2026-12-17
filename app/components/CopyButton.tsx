"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = Omit<ComponentProps<typeof Button>, "onClick" | "children" | "onCopy"> & {
  /** Built when the button is pressed, so it always matches what is on screen. */
  getText: () => string;
  icon: ReactNode;
  children: ReactNode;
  /** Runs only once the text is really on the clipboard. */
  onCopied?: (text: string) => void;
};

/**
 * Copies text and says so once it has worked. When the browser refuses, it
 * shows the text already selected, so it can still be copied by hand. Put it
 * in a container that wraps: the fallback takes a row of its own.
 */
export default function CopyButton({ getText, icon, children, onCopied, ...props }: Props) {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState<string | null>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  useEffect(() => {
    if (fallback !== null) fieldRef.current?.select();
  }, [fallback]);

  const copy = async () => {
    const text = getText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setCopied(false);
      setFallback(text);
      return;
    }
    setFallback(null);
    setCopied(true);
    onCopied?.(text);
  };

  return (
    <>
      <Button type="button" size="sm" {...props} onClick={copy}>
        {copied ? <Check aria-hidden /> : icon}
        {copied ? "Copied" : children}
      </Button>
      <span role="status" className="sr-only">
        {copied ? "Copied to your clipboard" : ""}
      </span>
      {fallback !== null && (
        <div className="order-last w-full basis-full space-y-1.5">
          <label htmlFor={fieldId} className="block text-sm">
            Your browser blocked the copy. Copy this text instead:
          </label>
          <textarea
            ref={fieldRef}
            id={fieldId}
            readOnly
            value={fallback}
            rows={fallback.includes("\n") ? 6 : 2}
            onFocus={(e) => e.currentTarget.select()}
            className="block w-full resize-y rounded-md border border-input bg-surface-0 p-2 font-mono text-xs break-all"
          />
        </div>
      )}
    </>
  );
}
