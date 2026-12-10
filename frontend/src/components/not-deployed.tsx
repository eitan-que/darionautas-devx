import { Card } from "./ui/card";

/** Shown instead of crypto flows when no deployment record exists for the network. */
export function NotDeployed() {
  return (
    <Card className="p-6">
      <h2 className="text-lg font-semibold text-ink">Crypto payment links are not live on this network yet</h2>
      <p className="mt-2 text-[15px] leading-relaxed text-muted">
        COBRO&apos;s contracts have no deployment record for the configured network, so a link created here could not be
        paid. Deploy them with{" "}
        <code className="rounded bg-canvas px-1.5 py-0.5 text-sm">just -f off-chain/Justfile settings-init</code> (see
        the README), then reload.
      </p>
    </Card>
  );
}
