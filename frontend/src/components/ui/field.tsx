import type { ReactNode } from "react";

// Label, control, hint and error in one place, so every form reads the same
// and errors are announced and tied to their input.

export const inputClass =
  "block w-full min-h-11 rounded-control bg-surface px-3.5 text-ink ring-1 ring-line-strong " +
  "placeholder:text-muted/70 transition-shadow duration-150 focus:outline-none focus:ring-2 focus:ring-brand " +
  "aria-[invalid=true]:ring-danger";

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
