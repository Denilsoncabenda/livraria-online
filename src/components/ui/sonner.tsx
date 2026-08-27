"use client";

import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group font-sans"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-card group-[.toaster]:text-card-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg group-[.toaster]:rounded-xl group-[.toaster]:p-3.5 group-[.toaster]:font-sans group-[.toaster]:border",
          title: "group-[.toast]:font-semibold group-[.toast]:text-foreground group-[.toast]:text-xs group-[.toast]:font-sans",
          description: "group-[.toast]:text-muted-foreground group-[.toast]:text-xs group-[.toast]:font-sans",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:font-sans",
          cancelButton:
            "group-[.toast]:bg-secondary group-[.toast]:text-secondary-foreground group-[.toast]:font-sans",
          closeButton:
            "group-[.toast]:bg-secondary group-[.toast]:text-muted-foreground group-[.toast]:border-border hover:group-[.toast]:text-foreground",
          success:
            "group-[.toaster]:border-accent/40 group-[.toaster]:bg-card group-[.toaster]:text-foreground",
          error:
            "group-[.toaster]:border-destructive/40 group-[.toaster]:bg-card group-[.toaster]:text-destructive",
          info:
            "group-[.toaster]:border-primary/40 group-[.toaster]:bg-card group-[.toaster]:text-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
