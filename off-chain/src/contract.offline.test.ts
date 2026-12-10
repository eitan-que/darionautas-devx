import {
  conStr0,
  conStr1,
  DEFAULT_PROTOCOL_PARAMETERS,
  DEFAULT_V1_COST_MODEL_LIST,
  DEFAULT_V2_COST_MODEL_LIST,
  DEFAULT_V3_COST_MODEL_LIST,
  deserializeAddress,
  MeshWallet,
  OfflineFetcher,
  serializeData,
  type UTxO,
} from "@meshsdk/core";
import { beforeEach, describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./blueprint.js";
import { PaymentIntentContract } from "./contract.js";
import { ADA } from "./datum.js";
import { settingsRefFor } from "./settings.js";

// Offline integration test: builds the real create / pay / cancel transactions
// with the bundled validator and runs it through Mesh's local script evaluator.
// The "chain" is an OfflineFetcher seeded with fabricated UTxOs: this checks
// that the off-chain builders and the on-chain rules agree, with no network.
// It does not prove ledger-level behaviour (double spends, fees, inclusion);
// the devnet test (contract.integration.test.ts) covers that.

const deployment = {
  seedUtxo: { txHash: "ab".repeat(32), outputIndex: 0 },
  authKeyHash: "00".repeat(28),
  applyDelay: 0,
};
const settings = settingsRefFor(deployment, 0);

/** Mesh's OfflineFetcher leaves cost models unimplemented; serve the defaults. */
class OfflineChain extends OfflineFetcher {
  override async fetchCostModels(): Promise<number[][]> {
    return [DEFAULT_V1_COST_MODEL_LIST, DEFAULT_V2_COST_MODEL_LIST, DEFAULT_V3_COST_MODEL_LIST];
  }
}

let txCounter = 0;
const fakeTxHash = () => (++txCounter).toString(16).padStart(64, "0");

function walletUtxo(address: string, lovelace: bigint): UTxO {
  return {
    input: { txHash: fakeTxHash(), outputIndex: 0 },
    output: { address, amount: [{ unit: "lovelace", quantity: lovelace.toString() }] },
  };
}

function settingsUtxo(paused: boolean): UTxO {
  const flag = paused ? conStr1([]) : conStr0([]);
  const datum = conStr0([conStr0([flag]), conStr1([]), conStr1([])]);
  return {
    input: { txHash: fakeTxHash(), outputIndex: 0 },
    output: {
      address: settings.address,
      amount: [
        { unit: "lovelace", quantity: "2000000" },
        { unit: settings.policyId + settings.tokenName, quantity: "1" },
      ],
      plutusData: serializeData(datum, "JSON"),
    },
  };
}

async function walletOn(fetcher: OfflineChain): Promise<{ wallet: MeshWallet; address: string }> {
  const brewed = MeshWallet.brew();
  const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
  const wallet = new MeshWallet({ networkId: 0, fetcher, key: { type: "mnemonic", words } });
  await wallet.init();
  const address = await wallet.getChangeAddress();
  fetcher.addUTxOs([walletUtxo(address, 5_000_000n), walletUtxo(address, 500_000_000n)]);
  return { wallet, address };
}

(hasBundledBlueprint() ? describe : describe.skip)("Payment intents (offline, local script evaluation)", () => {
  let fetcher: OfflineChain;

  beforeEach(() => {
    fetcher = new OfflineChain("preprod");
    fetcher.addProtocolParameters({ ...DEFAULT_PROTOCOL_PARAMETERS, epoch: 0 });
  });

  async function setup(paused: boolean) {
    fetcher.addUTxOs([settingsUtxo(paused)]);
    const operator = await walletOn(fetcher);
    const freelancer = await walletOn(fetcher);
    const customer = await walletOn(fetcher);
    const contract = new PaymentIntentContract({
      provider: fetcher as never,
      network: "preprod",
      networkId: 0,
      settings,
      treasury: operator.address,
    });
    const params = {
      owner: { kind: "key" as const, hash: deserializeAddress(freelancer.address).pubKeyHash },
      recipient: freelancer.address,
      asset: ADA,
      amount: 25_000_000n,
      fee: 2_000_000n,
      deadline: Date.now() + 30 * 60_000,
    };
    return { contract, freelancer, customer, params };
  }

  it("creates an intent and pays it", async () => {
    const { contract, freelancer, customer, params } = await setup(false);

    const created = await contract.createIntent(freelancer.wallet, params);
    fetcher.addSerializedTransaction(created.built.tx);
    const intent = await contract.findIntent(created.datum.intentId);
    expect(intent?.datum).toEqual(created.datum);

    const paid = await contract.payIntent(customer.wallet, intent!);
    expect(paid.txHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("lets the owner cancel an open intent", async () => {
    const { contract, freelancer, params } = await setup(false);
    const created = await contract.createIntent(freelancer.wallet, params);
    fetcher.addSerializedTransaction(created.built.tx);
    const intent = await contract.findIntent(created.datum.intentId);
    const cancelled = await contract.cancelIntent(freelancer.wallet, intent!);
    expect(cancelled.txHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses to create an intent while the protocol is paused", async () => {
    const { contract, freelancer, params } = await setup(true);
    // Script evaluation is what fails, not anything else in the build.
    await expect(contract.createIntent(freelancer.wallet, params)).rejects.toThrow(/script|evaluat/i);
  });
});
