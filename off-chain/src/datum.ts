import {
  builtinByteString,
  conStr0,
  conStr1,
  deserializeAddress,
  deserializeDatum,
  integer,
  pubKeyAddress,
  scriptAddress,
  serializeAddressObj,
  serializeData,
  type PubKeyAddress,
  type ScriptAddress,
} from "@meshsdk/core";
import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";

// Pure encoding of the on-chain PaymentIntentDatum (on-chain/lib/cobro/types.ak)
// to and from Plutus data in Mesh's JSON format. No I/O; safe in a browser.

/** An asset: empty policy id and name mean ADA (lovelace). */
export type AssetId = { policyId: string; assetName: string };

export const ADA: AssetId = { policyId: "", assetName: "" };

/** Who may cancel an intent: a payment key hash or a script hash. */
export type IntentOwner = { kind: "key" | "script"; hash: string };

export type PaymentIntentDatum = {
  /** 32-byte hex id, also the asset name of the intent NFT. */
  intentId: string;
  owner: IntentOwner;
  /** Bech32 address the payment settles to. */
  recipient: string;
  asset: AssetId;
  /** Base units of `asset` the recipient must receive. */
  amount: bigint;
  /** Base units of `asset` paid to the COBRO treasury. */
  fee: bigint;
  /** POSIX ms; payments must be valid entirely before it. */
  deadline: number;
};

export type OutRef = { txHash: string; outputIndex: number };

/**
 * blake2b_256(tx id ++ output index as 2 big-endian bytes). Mirrors
 * `intent_id_from_seed` in on-chain/lib/cobro/intent.ak.
 */
export function intentIdFromSeed(seed: OutRef): string {
  if (!Number.isInteger(seed.outputIndex) || seed.outputIndex < 0 || seed.outputIndex > 0xffff) {
    throw new RangeError(`Seed output index out of range: ${seed.outputIndex}`);
  }
  const txId = hexToBytes(seed.txHash);
  const bytes = new Uint8Array(txId.length + 2);
  bytes.set(txId);
  bytes[txId.length] = seed.outputIndex >> 8;
  bytes[txId.length + 1] = seed.outputIndex & 0xff;
  return bytesToHex(blake2b(bytes, { dkLen: 32 }));
}

/** A bech32 Shelley address as Plutus `Address` data. */
export function addressToData(bech32: string): PubKeyAddress | ScriptAddress {
  const parts = deserializeAddress(bech32);
  const stakeHash = parts.stakeCredentialHash || parts.stakeScriptCredentialHash;
  const stakeIsScript = parts.stakeScriptCredentialHash !== "";
  if (parts.pubKeyHash) {
    return pubKeyAddress(parts.pubKeyHash, stakeHash || undefined, stakeIsScript);
  }
  return scriptAddress(parts.scriptHash, stakeHash || undefined, stakeIsScript);
}

function ownerToData(owner: IntentOwner) {
  const hash = builtinByteString(owner.hash);
  return owner.kind === "key" ? conStr0([hash]) : conStr1([hash]);
}

/** The datum in Mesh JSON format, ready for `{ type: "JSON", content }`. */
export function intentDatumToData(datum: PaymentIntentDatum) {
  return conStr0([
    builtinByteString(datum.intentId),
    ownerToData(datum.owner),
    addressToData(datum.recipient),
    builtinByteString(datum.asset.policyId),
    builtinByteString(datum.asset.assetName),
    integer(datum.amount),
    integer(datum.fee),
    integer(datum.deadline),
  ]);
}

/** CBOR hex of the datum, as it appears inline in the intent UTxO. */
export function serializeIntentDatum(datum: PaymentIntentDatum): string {
  return serializeData(intentDatumToData(datum), "JSON");
}

type JsonBytes = { bytes: string };
type JsonInt = { int: number | bigint };
type JsonConstr = { constructor: number | bigint; fields: unknown[] };
type Constr = { index: number; fields: unknown[] };

function asBytes(value: unknown, field: string): string {
  if (typeof value === "object" && value !== null && "bytes" in value) {
    return (value as JsonBytes).bytes;
  }
  throw new TypeError(`Datum field ${field} is not a byte string`);
}

function asInt(value: unknown, field: string): bigint {
  if (typeof value === "object" && value !== null && "int" in value) {
    return BigInt((value as JsonInt).int);
  }
  throw new TypeError(`Datum field ${field} is not an integer`);
}

/**
 * A Plutus constructor. Every JS object inherits a `constructor` property, so
 * its type is checked, not its presence; Mesh decodes the index as a bigint.
 */
function asConstr(value: unknown, field: string): Constr {
  if (typeof value === "object" && value !== null) {
    const { constructor: index, fields } = value as JsonConstr;
    if ((typeof index === "number" || typeof index === "bigint") && Array.isArray(fields)) {
      return { index: Number(index), fields };
    }
  }
  throw new TypeError(`Datum field ${field} is not a constructor`);
}

/**
 * Decode an intent datum from its CBOR. Throws on any shape mismatch, so a
 * UTxO with a foreign datum is never mistaken for an intent.
 */
export function parseIntentDatum(cbor: string, networkId: number): PaymentIntentDatum {
  const root = asConstr(deserializeDatum(cbor), "root");
  if (root.index !== 0 || root.fields.length !== 8) {
    throw new TypeError("Not a PaymentIntentDatum");
  }
  const [id, owner, recipient, policy, name, amount, fee, deadline] = root.fields;
  const ownerConstr = asConstr(owner, "owner");
  const ownerHash = asBytes(ownerConstr.fields[0], "owner.hash");
  asConstr(recipient, "recipient");
  return {
    intentId: asBytes(id, "intent_id"),
    owner: { kind: ownerConstr.index === 0 ? "key" : "script", hash: ownerHash },
    recipient: serializeAddressObj(recipient as PubKeyAddress | ScriptAddress, networkId),
    asset: { policyId: asBytes(policy, "asset_policy"), assetName: asBytes(name, "asset_name") },
    amount: asInt(amount, "amount"),
    fee: asInt(fee, "fee"),
    deadline: Number(asInt(deadline, "deadline")),
  };
}

/** Asset unit as Mesh names it: "lovelace", or policy id + hex asset name. */
export function assetUnit(asset: AssetId): string {
  return asset.policyId === "" ? "lovelace" : asset.policyId + asset.assetName;
}
