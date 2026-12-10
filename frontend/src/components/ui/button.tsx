import Link from "next/link";
import type { ComponentProps } from "react";

// The one button of the product. `primary` is the single brand-coloured
// action of a screen; `secondary` and `quiet` support it.

type Variant = "primary" | "secondary" | "quiet";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-5 text-[15px] font-semibold " +
  "transition-[background-color,box-shadow,transform,color] duration-150 ease-out active:scale-[.97] " +
  "disabled:pointer-events-none disabled:opacity-50 touch-manipulation";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-white shadow-raised hover:bg-brand-pressed",
  secondary: "bg-surface text-navy ring-1 ring-line-strong hover:ring-navy/40",
  quiet: "text-navy hover:bg-navy/5",
};

export function buttonClass(variant: Variant = "primary", extra = ""): string {
  return `${base} ${variants[variant]} ${extra}`.trim();
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type="button" className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}
