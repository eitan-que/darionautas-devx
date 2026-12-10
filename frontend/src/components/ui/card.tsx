import type { ComponentProps } from "react";

export function Card({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={`rounded-card bg-surface shadow-raised ring-1 ring-line ${className}`} {...props} />;
}
