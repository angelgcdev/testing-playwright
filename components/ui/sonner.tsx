"use client";

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4 text-[var(--green)]" />,
        info: <InfoIcon className="size-4 text-[var(--purple)]" />,
        warning: <TriangleAlertIcon className="size-4 text-amber-500" />,
        error: <OctagonXIcon className="size-4 text-[var(--red)]" />,
        loading: (
          <Loader2Icon className="size-4 animate-spin text-[var(--legacy-muted)]" />
        ),
      }}
      toastOptions={{
        classNames: {
          toast:
            "font-sans text-[13px] rounded-xl border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] shadow-lg",
          description: "text-[var(--legacy-muted)]",
          actionButton: "bg-[var(--purple)] text-white",
          cancelButton: "bg-[var(--track)] text-[var(--ink)]",
        },
      }}
      style={
        {
          "--normal-bg": "var(--card)",
          "--normal-text": "var(--ink)",
          "--normal-border": "var(--line)",
          "--border-radius": "12px",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };
