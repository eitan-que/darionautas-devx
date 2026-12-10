import {
  applyParamsToScript,
  builtinByteString,
  type BuiltTx,
  conStr0,
  conStr1,
  guard,
  type IFetcher,
  integer,
  type ISubmitter,
  mint,
  type NetworkInput,
  output,
  referenceInput,
  resolveScriptHash,
  spend,
  TxBuilder,
  type TxWallet,
  type UTxO,
  validity,
} from "@meshsdk/core";

import { getPaymentIntentCode, LANGUAGE_VERSION } from "./blueprint.js";
import {
  addressToData,
  assetUnit,
  type IntentOwner,
  intentDatumToData,
  intentIdFromSeed,
  parseIntentDatum,
  type AssetId,
  type PaymentIntentDatum,
} from "./datum.js";

// Transaction builders for COBRO crypto Payment Intents (spec/payment-intent.md).
// Framework-agnostic: no Node-only imports, so a browser frontend can build
// transactions with a CIP-30 wallet and a backend with a MeshWallet.

/** Reads chain state and submits. Every Mesh provider (Blockfrost, Yaci) is both. */
export type ChainProvider = IFetcher & ISubmitter;

/** The contracts-library Settings instance that can pause COBRO. */
export type SettingsRef = { policyId: string; tokenName: string; address: string };

/**
 * Smallest ADA amount COBRO settles in one output. Below it an output can fall
 * under the ledger's minimum UTxO value and the payment could not be built.
 */
export const MIN_ADA_SETTLEMENT = 1_500_000n;

/** Longest validity window given to a payment transaction. */
export const PAY_TTL_MS = 10 * 60_000;

export type CreateIntentParams = {
  owner: IntentOwner;
  recipient: string;
  asset: AssetId;
  amount: bigint;
  fee: bigint;
  deadline: number;
};

export type IntentUtxo = { utxo: UTxO; datum: PaymentIntentDatum };

/** The UTxO holding the settings NFT, or undefined if it isn't on chain. */
export async function findSettingsUtxo(
  fetcher: IFetcher,
  settings: SettingsRef,
): Promise<UTxO | undefined> {
  const utxos = await fetcher.fetchAddressUTxOs(
    settings.address,
    settings.policyId + settings.tokenName,
  );
  return utxos.find((u) => u.output.plutusData !== undefined);
}

/** Rejects intent parameters the validator or the ledger would refuse. */
export function validateIntentParams(params: CreateIntentParams, now: number): void {
  if (params.amount <= 0n) throw new RangeError("amount must be positive");
  if (params.fee < 0n) throw new RangeError("fee must not be negative");
  if (params.deadline <= now) throw new RangeError("deadline must be in the future");
  const isAda = params.asset.policyId === "";
  if (isAda && params.asset.assetName !== "") {
    throw new RangeError("ADA has no asset name");
  }
  if (!isAda && !/^[0-9a-f]{56}$/.test(params.asset.policyId)) {
    throw new RangeError("asset policy id must be 28 bytes of hex");
  }
  if (isAda && params.fee > 0n && params.fee < MIN_ADA_SETTLEMENT) {
    throw new RangeError(`an ADA fee must be 0 or at least ${MIN_ADA_SETTLEMENT} lovelace`);
  }
}

const tag = (intentId: string) => ({ type: "JSON" as const, content: builtinByteString(intentId) });

const createRedeemer = (seed: { txHash: string; outputIndex: number }) => ({
  type: "JSON" as const,
  content: conStr0([conStr0([builtinByteString(seed.txHash), integer(seed.outputIndex)])]),
});
const BURN = { type: "JSON" as const, content: conStr1([]) };
const PAY = { type: "JSON" as const, content: conStr0([]) };
const CANCEL = { type: "JSON" as const, content: conStr1([]) };

export type PaymentIntentContractInput = {
  provider: ChainProvider;
  /** "preview" | "preprod" | "mainnet" or a devnet `customNetwork(...)`. */
  network: NetworkInput;
  networkId: number;
  settings: SettingsRef;
  /** Bech32 address that receives COBRO fees (a validator parameter). */
  treasury: string;
};

export class PaymentIntentContract {
  readonly scriptCode: string;
  readonly policyId: string;
  readonly scriptAddress: string;
  private readonly builder: TxBuilder;

  constructor(private readonly input: PaymentIntentContractInput) {
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    this.scriptCode = applyParamsToScript(
      getPaymentIntentCode(),
      [
        builtinByteString(input.settings.policyId),
        builtinByteString(input.settings.tokenName),
        addressToData(input.treasury),
      ],
      "JSON",
    );
    this.policyId = resolveScriptHash(this.scriptCode, LANGUAGE_VERSION);
    this.scriptAddress = this.builder.scriptAddress({
      code: this.scriptCode,
      version: LANGUAGE_VERSION,
    });
  }

  private get script() {
    return { code: this.scriptCode, version: LANGUAGE_VERSION };
  }

  private async settingsUtxo(): Promise<UTxO> {
    const utxo = await findSettingsUtxo(this.input.provider, this.input.settings);
    if (utxo === undefined) {
      throw new Error(`Settings UTxO not found at ${this.input.settings.address}`);
    }
    return utxo;
  }

  /**
   * Mint the intent NFT and lock it at the script with the intent datum. The
   * wallet pays the ADA deposit held by the intent UTxO, which returns to the
   * recipient on payment or to the owner's wallet on cancellation.
   */
  async createIntent(
    wallet: TxWallet,
    params: CreateIntentParams,
  ): Promise<{ built: BuiltTx; datum: PaymentIntentDatum }> {
    validateIntentParams(params, Date.now());
    const { utxos } = await this.builder.readPayer(wallet);
    const seed = utxos[0];
    if (seed === undefined) throw new Error("The wallet has no UTxOs to seed the intent");
    const intentId = intentIdFromSeed(seed);
    const datum: PaymentIntentDatum = { ...params, intentId };

    const built = await this.builder.build(
      [
        spend.pubKey({ utxo: seed, label: "seed" }),
        mint.plutus({
          script: this.script,
          redeemer: { data: createRedeemer(seed) },
          assets: { [intentId]: 1n },
        }),
        output({
          address: this.scriptAddress,
          value: { [this.policyId + intentId]: 1n },
          datum: { type: "inline", data: { type: "JSON", content: intentDatumToData(datum) } },
          label: "intent",
        }),
        referenceInput({ utxo: await this.settingsUtxo(), label: "settings" }),
      ],
      { payer: wallet },
    );
    return { built, datum };
  }

  /**
   * Settle an intent from the payer's wallet: pay the recipient (plus the
   * deposit) and the treasury, burn the NFT. Fails before submission when the
   * intent expired or the protocol is paused (script evaluation rejects it).
   */
  async payIntent(wallet: TxWallet, intent: IntentUtxo): Promise<BuiltTx> {
    const { datum, utxo } = intent;
    const now = Date.now();
    if (datum.deadline <= now) throw new Error("The payment intent has expired");
    const unit = assetUnit(datum.asset);
    const deposit = BigInt(utxo.output.amount.find((a) => a.unit === "lovelace")?.quantity ?? 0);
    const recipientValue =
      unit === "lovelace"
        ? { lovelace: datum.amount + deposit }
        : { lovelace: deposit, [unit]: datum.amount };

    const parts = [
      spend.plutus({ utxo, script: this.script, redeemer: { data: PAY }, label: "intent" }),
      mint.plutus({ script: this.script, redeemer: { data: BURN }, assets: { [datum.intentId]: -1n } }),
      referenceInput({ utxo: await this.settingsUtxo(), label: "settings" }),
      output({ address: datum.recipient, value: recipientValue, datum: { type: "inline", data: tag(datum.intentId) }, label: "recipient" }),
      validity({ until: Math.min(datum.deadline, now + PAY_TTL_MS) }),
    ];
    if (datum.fee > 0n) {
      parts.push(
        output({
          address: this.input.treasury,
          value: { [unit]: datum.fee },
          datum: { type: "inline", data: tag(datum.intentId) },
          label: "fee",
        }),
      );
    }
    return this.builder.build(parts, { payer: wallet });
  }

  /** Withdraw an unpaid intent; the owner's key must sign. Works while paused. */
  async cancelIntent(wallet: TxWallet, intent: IntentUtxo): Promise<BuiltTx> {
    const { datum, utxo } = intent;
    if (datum.owner.kind !== "key") {
      throw new Error("Cancelling a script-owned intent needs that script's withdraw-0 authorization");
    }
    return this.builder.build(
      [
        spend.plutus({ utxo, script: this.script, redeemer: { data: CANCEL }, label: "intent" }),
        mint.plutus({ script: this.script, redeemer: { data: BURN }, assets: { [datum.intentId]: -1n } }),
        guard.pubKey({ keyHash: datum.owner.hash }),
      ],
      { payer: wallet },
    );
  }

  /**
   * The live UTxO of an intent, or undefined once it was paid or cancelled.
   * Only UTxOs holding the intent NFT count, so a forged datum is ignored.
   */
  async findIntent(intentId: string): Promise<IntentUtxo | undefined> {
    const utxos = await this.input.provider.fetchAddressUTxOs(
      this.scriptAddress,
      this.policyId + intentId,
    );
    for (const utxo of utxos) {
      if (utxo.output.plutusData === undefined) continue;
      const datum = parseIntentDatum(utxo.output.plutusData, this.input.networkId);
      if (datum.intentId === intentId) return { utxo, datum };
    }
    return undefined;
  }
}

/** The wallet's change address in bech32 (CIP-30 wallets report it as hex). */
export async function walletChangeAddress(wallet: TxWallet, network: NetworkInput): Promise<string> {
  return (await new TxBuilder({ network }).readPayer(wallet)).changeAddress;
}
