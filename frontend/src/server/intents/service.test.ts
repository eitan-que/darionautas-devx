import { serializeIntentDatum } from "cobro-off-chain";
import { beforeEach, describe, expect, it } from "vitest";

import type { ChainReader, ChainTx, ChainUtxo, OutRef } from "../chain/reader";
import { type Db, openDatabase } from "../db/client";
import type { Deployment } from "../deployment";
import { AppError } from "../http";

import { getIntent, type IntentDeps, listIntents, registerCryptoIntent, submitCryptoPayment } from "./service";
import { settlementTag } from "./settlement";

// Service tests on a real (in-memory) PostgreSQL with a fake chain. Addresses
// are deterministic test addresses for the key hashes cc…, bb… and dd….
const RECIPIENT = "addr_test1vrxvenxvenxvenxvenxvenxvenxvenxvenxvenxvenxvenqy39q57";
const TREASURY = "addr_test1vzamhwamhwamhwamhwamhwamhwamhwamhwamhwamhwamhwc48zzn4";
const STRANGER = "addr_test1vrwamhwamhwamhwamhwamhwamhwamhwamhwamhwamhwamhg0hkva0";
const OWNER_KEY = "cc".repeat(28);
const ID = "2b".repeat(32);
const SCRIPT = "addr_test1wscript";
const POLICY = "aa".repeat(28);
const UTXO: OutRef = { txHash: "01".repeat(32), outputIndex: 0 };
const PAY_TX = "f1".repeat(32);
const NOW = new Date("2026-12-11T12:00:00Z");

const deployment: Deployment = {
  network: "preprod",
  settingsRef: { policyId: "11".repeat(28), tokenName: "", address: "addr_test1settings" },
  treasury: TREASURY,
  paymentIntent: { policyId: POLICY, scriptAddress: SCRIPT },
};

const datum = {
  intentId: ID,
  owner: { kind: "key" as const, hash: OWNER_KEY },
  recipient: RECIPIENT,
  asset: { policyId: "", assetName: "" },
  amount: 100_000_000n,
  fee: 1_500_000n,
  deadline: NOW.getTime() + 3_600_000,
};

class FakeChain implements ChainReader {
  utxos: ChainUtxo[] = [];
  txs = new Map<string, ChainTx>();
  spent = new Map<string, string>();

  async utxosWithAsset(address: string, unit: string) {
    return address === SCRIPT && unit === POLICY + ID ? this.utxos : [];
  }
  async transaction(hash: string) {
    return this.txs.get(hash) ?? null;
  }
  async spentBy(ref: OutRef) {
    return this.spent.get(`${ref.txHash}#${ref.outputIndex}`) ?? null;
  }

  publish(d = datum) {
    this.utxos = [{ ...UTXO, address: SCRIPT, amount: [], inlineDatum: serializeIntentDatum(d) }];
  }
  confirmPayment(hash = PAY_TX, recipientLovelace = 102_000_000n) {
    this.txs.set(hash, {
      hash,
      inputs: [UTXO],
      outputs: [
        {
          address: RECIPIENT,
          amount: [{ unit: "lovelace", quantity: String(recipientLovelace) }],
          inlineDatum: settlementTag(ID),
        },
        { address: TREASURY, amount: [{ unit: "lovelace", quantity: "1500000" }], inlineDatum: settlementTag(ID) },
      ],
    });
    this.spent.set(`${UTXO.txHash}#${UTXO.outputIndex}`, hash);
    this.utxos = [];
  }
}

const request = (overrides: Partial<Parameters<typeof registerCryptoIntent>[1]> = {}) => ({
  intentId: ID,
  description: "Visual identity design",
  ownerAddress: RECIPIENT,
  signature: { signature: "aa", key: "bb" },
  ...overrides,
});

async function expectAppError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toSatisfy((e: unknown) => e instanceof AppError && e.code === code);
}

describe("intents service", () => {
  let db: Db;
  let chain: FakeChain;
  let deps: IntentDeps;
  let now: Date;

  beforeEach(async () => {
    db = await openDatabase();
    chain = new FakeChain();
    now = NOW;
    deps = { db, chain, deployment, now: () => now, verifySignature: async () => true };
  });

  describe("registration", () => {
    it("registers an intent with terms read from the chain", async () => {
      chain.publish();
      const view = await registerCryptoIntent(deps, request());
      expect(view).toMatchObject({ id: ID, status: "open", amount: "100000000", fee: "1500000", recipient: RECIPIENT });
    });

    it("is idempotent", async () => {
      chain.publish();
      await registerCryptoIntent(deps, request());
      const again = await registerCryptoIntent(deps, request({ description: "Changed" }));
      expect(again.description).toBe("Visual identity design");
    });

    it("rejects an invalid signature", async () => {
      chain.publish();
      await expectAppError(
        registerCryptoIntent({ ...deps, verifySignature: async () => false }, request()),
        "bad_signature",
      );
    });

    it("rejects a signer who is not the on-chain owner", async () => {
      chain.publish();
      await expectAppError(registerCryptoIntent(deps, request({ ownerAddress: STRANGER })), "not_owner");
    });

    it("asks to retry while the intent is not on chain", async () => {
      await expectAppError(registerCryptoIntent(deps, request()), "not_on_chain_yet");
    });

    it("rejects an on-chain fee below COBRO's fee", async () => {
      chain.publish({ ...datum, fee: 0n });
      await expectAppError(registerCryptoIntent(deps, request()), "fee_too_low");
    });

    it("rejects an expired intent", async () => {
      chain.publish({ ...datum, deadline: NOW.getTime() - 1 });
      await expectAppError(registerCryptoIntent(deps, request()), "expired");
    });

    it("is unavailable when COBRO is not deployed on the network", async () => {
      await expectAppError(registerCryptoIntent({ ...deps, deployment: null }, request()), "not_deployed");
    });
  });

  describe("payment", () => {
    beforeEach(async () => {
      chain.publish();
      await registerCryptoIntent(deps, request());
    });

    it("stays processing until the transaction is on chain, then succeeds", async () => {
      expect((await submitCryptoPayment(deps, ID, PAY_TX)).status).toBe("processing");
      chain.confirmPayment();
      const view = await getIntent(deps, ID);
      expect(view).toMatchObject({ status: "succeeded", settledTxHash: PAY_TX });
    });

    it("does not trust the client: an unrelated transaction never settles", async () => {
      chain.txs.set(PAY_TX, { hash: PAY_TX, inputs: [{ txHash: "09".repeat(32), outputIndex: 1 }], outputs: [] });
      const view = await submitCryptoPayment(deps, ID, PAY_TX);
      expect(view.status).toBe("open");
    });

    it("treats replayed payment reports as one attempt", async () => {
      chain.confirmPayment();
      await submitCryptoPayment(deps, ID, PAY_TX);
      const again = await submitCryptoPayment(deps, ID, PAY_TX);
      expect(again.status).toBe("succeeded");
    });

    it("detects a payment nobody reported", async () => {
      chain.confirmPayment();
      expect((await getIntent(deps, ID)).status).toBe("succeeded");
    });

    it("detects an owner cancellation", async () => {
      chain.txs.set("c0".repeat(32), { hash: "c0".repeat(32), inputs: [UTXO], outputs: [] });
      chain.spent.set(`${UTXO.txHash}#0`, "c0".repeat(32));
      expect((await getIntent(deps, ID)).status).toBe("cancelled");
    });

    it("expires after the deadline", async () => {
      now = new Date(datum.deadline + 1);
      expect((await getIntent(deps, ID)).status).toBe("expired");
    });

    it("accepts a late confirmation after expiry", async () => {
      now = new Date(datum.deadline + 1);
      await getIntent(deps, ID);
      chain.confirmPayment();
      expect((await getIntent(deps, ID)).status).toBe("succeeded");
    });

    it("fails a submitted payment that never lands and reopens the intent", async () => {
      await submitCryptoPayment(deps, ID, PAY_TX);
      now = new Date(NOW.getTime() + 16 * 60_000);
      expect((await getIntent(deps, ID)).status).toBe("open");
    });

    it("keeps the stored state when the chain provider fails", async () => {
      chain.transaction = async () => {
        throw new Error("provider down");
      };
      await submitCryptoPayment(deps, ID, PAY_TX);
      expect((await getIntent(deps, ID)).status).toBe("processing");
    });
  });

  it("lists an owner's intents with totals", async () => {
    chain.publish();
    await registerCryptoIntent(deps, request());
    const list = await listIntents(deps, OWNER_KEY);
    expect(list).toMatchObject({ totalPending: "100000000", totalReceived: "0" });
    chain.confirmPayment();
    expect(await listIntents(deps, OWNER_KEY)).toMatchObject({ totalPending: "0", totalReceived: "100000000" });
    expect((await listIntents(deps, "ee".repeat(28))).intents).toEqual([]);
  });
});
