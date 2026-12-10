import { ButtonLink } from "@/components/ui/button";
import { RouteDiagram } from "@/components/route-diagram";

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="node-field pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-14 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:pt-24">
          <div className="max-w-xl">
            <h1 className="text-4xl font-semibold leading-[1.08] text-navy sm:text-5xl">
              One link. Any way to get paid.
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-muted">
              Payment links for freelancers who bill clients abroad. Your client pays from any Cardano wallet, and a
              validator on chain sends the ADA straight to your address.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <ButtonLink href="/new">Create payment link</ButtonLink>
              <ButtonLink href="#how-it-settles" variant="quiet">
                How a payment settles
              </ButtonLink>
            </div>
            <p className="mt-6 text-sm text-muted">Runs on the Cardano preprod testnet. Test ADA only.</p>
          </div>
          <RouteDiagram />
        </div>
      </section>

      <section id="how-it-settles" className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <h2 className="text-2xl font-semibold text-navy sm:text-3xl">How a payment settles</h2>
          <ol className="grid gap-8 text-[15px] leading-relaxed text-muted">
            <li>
              <h3 className="text-base font-semibold text-ink">The link lives on chain</h3>
              Creating a link locks its terms in a contract output: amount, your address, deadline. Nobody can change
              where the money goes afterwards, COBRO included.
            </li>
            <li>
              <h3 className="text-base font-semibold text-ink">Your client signs one transaction</h3>
              The validator accepts it only if you receive the full amount before the deadline. COBRO&apos;s fee is 1 %
              (1.5 ADA minimum), paid by the client on top and shown before they sign.
            </li>
            <li>
              <h3 className="text-base font-semibold text-ink">Paid means confirmed on chain</h3>A link shows as paid
              only after COBRO finds the transaction on chain. Returning to a success page proves nothing, so it is
              never treated as payment.
            </li>
            <li>
              <h3 className="text-base font-semibold text-ink">Cards and bank transfers come next</h3>
              They will settle through a licensed provider, confirmed by signed webhooks. None is integrated yet, and
              the checkout says so.
            </li>
          </ol>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-8">
          <p>COBRO · built for the Cardano DevX Hackathon 2026.</p>
          <p>Independent project, not affiliated with the Cardano Foundation or IOG.</p>
        </div>
      </footer>
    </>
  );
}
