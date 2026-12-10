import { bundledBlueprint } from "./blueprint.generated.js";

// Access to the CIP-57 blueprint produced by the on-chain `aiken build`. It is
// inlined at build time from ../blueprint/plutus.json (scripts/
// bundle-blueprint.mjs), so consumers never supply validators themselves.

/** Plutus language version the on-chain validators are compiled to. */
export const LANGUAGE_VERSION = "V3" as const;

/**
 * Shape of a CIP-57 blueprint. Only the fields this library reads are named;
 * the index signatures tolerate the other fields a real plutus.json carries.
 */
export type Blueprint = {
  validators: { title: string; compiledCode: string; [key: string]: unknown }[];
  [key: string]: unknown;
};

/**
 * Compiled code of the validator whose title ends with `suffix`. Aiken
 * prefixes titles with the module name ("payment_intent.payment_intent.mint"),
 * so matching on the suffix keeps the lookup independent of the file name.
 */
export function findValidator(blueprint: Blueprint, suffix: string): string {
  const validator = blueprint.validators.find(
    (v) => v.title === suffix || v.title.endsWith(`.${suffix}`),
  );
  if (!validator) {
    const known = blueprint.validators.map((v) => v.title).join(", ");
    throw new Error(`Validator "${suffix}" not found in blueprint. Available: ${known}`);
  }
  return validator.compiledCode;
}

export { bundledBlueprint };

export function hasBundledBlueprint(): boolean {
  return bundledBlueprint !== null;
}

/**
 * Unparameterised code of the `payment_intent` multi-validator (mint and spend
 * share one script). Throws when no blueprint was bundled.
 */
export function getPaymentIntentCode(): string {
  if (bundledBlueprint === null) {
    throw new Error(
      "No blueprint was bundled into this build. Run `just build` from the " +
        "repository root (on-chain first, so ../blueprint/plutus.json exists).",
    );
  }
  return findValidator(bundledBlueprint, "payment_intent.spend");
}
