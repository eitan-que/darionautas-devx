import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto grid max-w-lg justify-items-start gap-4 px-5 py-20 sm:px-8">
      <h1 className="text-2xl font-semibold text-navy">This payment link does not exist</h1>
      <p className="text-muted">
        Check that the link was copied whole. Links created on another network do not open here.
      </p>
      <ButtonLink href="/" variant="secondary">
        Go to COBRO
      </ButtonLink>
    </div>
  );
}
