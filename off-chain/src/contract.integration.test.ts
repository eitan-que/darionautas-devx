import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";
import { type BuiltTx, deserializeAddress, MeshWallet, YaciProvider } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./blueprint.js";
import { PaymentIntentContract } from "./contract.js";
import { ADA } from "./datum.js";
import { resolveNetwork, waitForTx, waitUntil } from "./node.js";
import { launchSettings, ProtocolSettings } from "./settings.js";

// End-to-end test against a real local devnet (Yaci DevKit), run by `just test`
// through devnet/scripts/devnet-test.sh. It covers the crypto Payment Intent
// lifecycle: create → pay → a second payment is impossible → cancel → pause.
//
// It runs only when a devnet is available (INDEXER_URL) and the blueprint is
// bundled; otherwise it skips so `just test` stays green without a devnet.
// Yaci DevKit supports Linux x64 and macOS arm64 only (not Windows).

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const canRun = indexerUrl !== "" && hasBundledBlueprint();
const requireDevnet = (process.env.CARDANO_INIT_REQUIRE_DEVNET ?? "").trim() !== "";

if (requireDevnet && indexerUrl !== "" && !hasBundledBlueprint()) {
  describe("Payment intents on a Yaci devnet", () => {
    it("must run under CARDANO_INIT_REQUIRE_DEVNET (devnet is live)", () => {
      throw new Error("Devnet is live but no bundled blueprint: run `just build` first.");
    });
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function poll<T>(fn: () => Promise<T>, ok: (v: T) => boolean, tries = 60): Promise<T> {
  for (let i = 0; i < tries; i++) {
    const value = await fn();
    if (ok(value)) return value;
    await wait(1000);
  }
  throw new Error("timed out waiting for the devnet to reach the expected state");
}

async function fundedWallet(provider: YaciProvider): Promise<MeshWallet> {
  const brewed = MeshWallet.brew();
  const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
  const wallet = new MeshWallet({
    networkId: 0,
    fetcher: provider,
    submitter: provider,
    key: { type: "mnemonic", words },
  });
  await wallet.init();
  const address = await wallet.getChangeAddress();
  // Yaci's top-up amount is in ADA. A small UTxO serves as collateral.
  await provider.addressTopup(address, "10");
  await provider.addressTopup(address, "10000");
  await poll(() => provider.fetchAddressUTxOs(address), (utxos) => utxos.length >= 2);
  return wallet;
}

async function submit(provider: YaciProvider, built: BuiltTx): Promise<string> {
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash);
  return built.txHash;
}

(canRun ? describe : describe.skip)("Payment intents on a Yaci devnet", () => {
  it("creates, pays once, rejects a second payment, cancels and pauses", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);
    const operator = await fundedWallet(provider);
    const freelancer = await fundedWallet(provider);
    const customer = await fundedWallet(provider);
    const treasury = await operator.getChangeAddress();
    const freelancerAddress = await freelancer.getChangeAddress();

    const network = await resolveNetwork(
      { network: "preprod", networkId: 0, provider: { kind: "yaci", url: indexerUrl, adminUrl }, mnemonic: [] },
      provider,
    );

    const launch = await launchSettings({ provider, wallet: operator, network, applyDelay: 0 });
    await submit(provider, launch.built);
    const settings = new ProtocolSettings({ provider, wallet: operator, network, deployment: launch.deployment });
    const contract = new PaymentIntentContract({
      provider,
      network,
      networkId: 0,
      settings: settings.ref,
      treasury,
    });

    const owner = { kind: "key" as const, hash: deserializeAddress(freelancerAddress).pubKeyHash };
    const intentParams = {
      owner,
      recipient: freelancerAddress,
      asset: ADA,
      amount: 25_000_000n,
      fee: 2_000_000n,
      deadline: Date.now() + 30 * 60_000,
    };

    // 1. The freelancer publishes the intent on chain.
    const created = await contract.createIntent(freelancer, intentParams);
    await submit(provider, created.built);
    const open = await contract.findIntent(created.datum.intentId);
    expect(open?.datum).toEqual(created.datum);

    // 2. The customer pays it; the intent UTxO is consumed and the NFT burned.
    const payTx = await submit(provider, await contract.payIntent(customer, open!));
    expect(await contract.findIntent(created.datum.intentId)).toBeUndefined();
    const settlement = (await provider.fetchUTxOs(payTx)).find(
      (u) => u.output.address === freelancerAddress && u.output.plutusData !== undefined,
    );
    const received = settlement?.output.amount.find((a) => a.unit === "lovelace")?.quantity;
    expect(BigInt(received ?? 0)).toBeGreaterThanOrEqual(intentParams.amount);

    // 3. Paying the same intent again is impossible: its UTxO no longer exists.
    await expect(
      contract.payIntent(customer, open!).then((built) => submit(provider, built)),
    ).rejects.toThrow();

    // 4. The owner can cancel an unpaid intent and recover the deposit.
    const second = await contract.createIntent(freelancer, intentParams);
    await submit(provider, second.built);
    const toCancel = await contract.findIntent(second.datum.intentId);
    await submit(provider, await contract.cancelIntent(freelancer, toCancel!));
    expect(await contract.findIntent(second.datum.intentId)).toBeUndefined();

    // 5. While the protocol is paused no intent can be created.
    const proposal = await settings.proposePaused(true);
    await submit(provider, proposal.built);
    await waitUntil(provider, proposal.applyAfter);
    await submit(provider, await settings.apply());
    expect((await settings.read()).paused).toBe(true);
    await expect(contract.createIntent(freelancer, intentParams)).rejects.toThrow();
  }, 900_000);
});
