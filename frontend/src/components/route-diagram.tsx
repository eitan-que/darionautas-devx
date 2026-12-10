import { CreditCard, Landmark, Link2, Wallet } from "lucide-react";

// The product's mechanic as a diagram: payment methods converge on one link,
// which settles to the freelancer. Only the live route (Cardano wallet) is
// drawn active and animated; the fiat routes are shown as not available yet.

const methods = [
  { icon: Wallet, label: "Cardano wallet", detail: "ADA · live on preprod", live: true },
  { icon: CreditCard, label: "Card", detail: "Not available yet", live: false },
  { icon: Landmark, label: "Bank transfer", detail: "Not available yet", live: false },
];

function Node({ icon: Icon, label, detail, live }: (typeof methods)[number]) {
  return (
    <div
      className={`flex items-center gap-3 rounded-control bg-surface px-3.5 py-3 ring-1 ${live ? "shadow-raised ring-brand/30" : "ring-line"}`}
    >
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-full ${live ? "bg-brand text-white" : "bg-canvas text-muted"}`}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className={`block text-sm font-semibold ${live ? "text-ink" : "text-muted"}`}>{label}</span>
        <span className="block text-xs text-muted">{detail}</span>
      </span>
    </div>
  );
}

export function RouteDiagram() {
  return (
    <figure
      aria-label="Payment methods converge on one COBRO link, which settles to your wallet. Only the Cardano wallet route is live."
      className="relative grid grid-cols-[minmax(0,1fr)_3rem_auto_3rem_auto] items-center sm:grid-cols-[minmax(0,1fr)_5rem_auto_5rem_auto]"
    >
      <div className="grid gap-3">
        {methods.map((m) => (
          <Node key={m.label} {...m} />
        ))}
      </div>

      <svg viewBox="0 0 80 200" preserveAspectRatio="none" className="h-full w-full" aria-hidden="true">
        <path
          d="M0 34 C40 34 40 100 80 100"
          className="fill-none stroke-brand"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M0 34 C40 34 40 100 80 100"
          className="route-pulse fill-none stroke-cyan"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
          pathLength={1}
        />
        <path
          d="M0 100 H80"
          className="fill-none stroke-line-strong"
          strokeWidth="1.5"
          strokeDasharray="4 5"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d="M0 166 C40 166 40 100 80 100"
          className="fill-none stroke-line-strong"
          strokeWidth="1.5"
          strokeDasharray="4 5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div className="grid place-items-center gap-2 rounded-card bg-navy px-4 py-5 text-center text-white shadow-floating">
        <Link2 className="size-5 text-cyan" aria-hidden="true" />
        <span className="text-sm font-semibold">One link</span>
        <span className="text-xs text-white/70 tabular">120 ADA</span>
      </div>

      <svg viewBox="0 0 80 10" preserveAspectRatio="none" className="h-2.5 w-full" aria-hidden="true">
        <path d="M0 5 H80" className="fill-none stroke-brand" strokeWidth="2" vectorEffect="non-scaling-stroke" />
        <path
          d="M0 5 H80"
          className="route-pulse route-pulse-late fill-none stroke-cyan"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
          pathLength={1}
        />
      </svg>

      <div className="grid place-items-center gap-1 rounded-card bg-surface px-3 py-4 text-center ring-1 ring-line sm:px-4">
        <span className="grid size-9 place-items-center rounded-full bg-success-tint text-success">
          <Wallet className="size-4" aria-hidden="true" />
        </span>
        <span className="text-xs font-semibold sm:text-sm">Your wallet</span>
      </div>
      <figcaption className="sr-only">Example amount for illustration.</figcaption>
    </figure>
  );
}
