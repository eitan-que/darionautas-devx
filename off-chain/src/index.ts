// Library entry point: the framework-agnostic core, importable from a backend
// or a browser frontend:
//
//   import { PaymentIntentContract, ProtocolSettings } from "cobro-off-chain";
//
// Node-only helpers (environment loading, wallets from a mnemonic, persisted
// deployment files) live behind the "cobro-off-chain/node" subpath so they
// never reach a browser bundle.
export * from "./blueprint.js";
export * from "./contract.js";
export * from "./datum.js";
export * from "./settings.js";

// Mesh primitives a frontend needs, re-exported so it shares this package's
// single copy of @meshsdk/core instead of bundling a second one.
export {
  BlockfrostProvider,
  checkSignature,
  deserializeAddress,
  type BuiltTx,
  type TxWallet,
} from "@meshsdk/core";
