"use client";

import { Toaster as Sonner } from "sonner";
import {
  CheckCircle,
  InfoCircle,
  WarningTriangle,
  XmarkCircle,
} from "iconoir-react";
import { useTheme } from "@/components/providers/ThemeProvider";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme } = useTheme();

  return (
    <Sonner
      theme={theme}
      className="toaster group font-sans"
      icons={{
        success: (
          <CheckCircle className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        ),
        error: (
          <XmarkCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
        ),
        warning: (
          <WarningTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        ),
        info: (
          <InfoCircle className="h-4 w-4 shrink-0 text-primary" />
        ),
      }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-card-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg group-[.toaster]:rounded-lg group-[.toaster]:p-3.5 group-[.toaster]:font-sans group-[.toaster]:border",
          title:
            "group-[.toast]:font-semibold group-[.toast]:text-foreground group-[.toast]:text-xs group-[.toast]:font-sans",
          description:
            "group-[.toast]:text-muted-foreground group-[.toast]:text-xs group-[.toast]:font-sans",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:font-sans",
          cancelButton:
            "group-[.toast]:bg-secondary group-[.toast]:text-secondary-foreground group-[.toast]:font-sans",
          closeButton:
            "group-[.toast]:bg-secondary group-[.toast]:text-muted-foreground group-[.toast]:border-border hover:group-[.toast]:text-foreground",
          success:
            "group-[.toaster]:border-emerald-500/40 group-[.toaster]:bg-card group-[.toaster]:text-foreground",
          error:
            "group-[.toaster]:border-red-500/45 group-[.toaster]:bg-card group-[.toaster]:text-foreground",
          warning:
            "group-[.toaster]:border-amber-500/45 group-[.toaster]:bg-card group-[.toaster]:text-foreground",
          info:
            "group-[.toaster]:border-primary/40 group-[.toaster]:bg-card group-[.toaster]:text-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
