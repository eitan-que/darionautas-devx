import { deserializeAddress } from "@meshsdk/core";

import { getPaymentIntentCode, hasBundledBlueprint } from "./blueprint.js";
import { ADA } from "./datum.js";
import {
  createPaymentIntentContractFromEnv,
  createWalletFromEnv,
  type ChainEnv,
  deploymentPath,
  loadDeployment,
  loadEnv,
  resolveNetwork,
  saveDeployment,
  topupOnDevnet,
  waitForTx,
  waitUntil,
} from "./node.js";
import { launchSettings } from "./settings.js";

// Operator CLI for the COBRO on-chain protocol (`just -f off-chain/Justfile ...`).
// It submits real transactions when the blueprint is bundled and the required
// environment is present, and prints guidance otherwise.
//
//   npm start                                   # status: blueprint, env, settings, script ids
//   npx tsx src/cli.ts settings-init [delayMs]  # launch the Settings instance
//   npx tsx src/cli.ts pause | unpause          # propose + apply the pause flag
//   npx tsx src/cli.ts create <lovelace> <minutes> [feeLovelace]
//   npx tsx src/cli.ts pay <intentId>
//   npx tsx src/cli.ts cancel <intentId>

async function printStatus(): Promise<void> {
  if (!hasBundledBlueprint()) {
    console.log("No blueprint bundled. Run `just build` from the repository root.");
    return;
  }
  console.log(`payment_intent validator: ${getPaymentIntentCode().length / 2} bytes (unparameterised)`);

  const env = loadEnv();
  if (!env.ok) {
    console.log("To submit transactions, set the following (see .env.example):");
    for (const key of env.missing) console.log(`  - ${key}`);
    return;
  }

  const record = loadDeployment(deploymentPath(env.env));
  if (record === null) {
    console.log("Environment ready. No Settings instance yet; launch one with:");
    console.log("  npx tsx src/cli.ts settings-init");
    return;
  }
  const { settings, contract } = await createPaymentIntentContractFromEnv({
    env: env.env,
    deployment: record.settings,
  });
  console.log(`Network:                 ${env.env.network}`);
  console.log(`Settings policy id:      ${settings.ref.policyId}`);
  console.log(`Settings address:        ${settings.ref.address}`);
  console.log(`Payment intent policy:   ${contract.policyId}`);
  console.log(`Payment intent address:  ${contract.scriptAddress}`);
  try {
    const state = await settings.read();
    console.log(`Settings: pause_protocol = ${state.paused}`);
    if (state.pending) {
      const at = new Date(state.pending.applyAfter).toISOString();
      console.log(`  pending: pause_protocol = ${state.pending.paused} (apply after ${at})`);
    }
  } catch (err) {
    console.log(err instanceof Error ? err.message : String(err));
  }
}

function requireEnv(): ChainEnv {
  if (!hasBundledBlueprint()) {
    throw new Error(
      "No blueprint bundled. Build on-chain first: " +
        "just -f ../on-chain/Justfile build",
    );
  }
  const env = loadEnv();
  if (!env.ok) {
    throw new Error(
      `Missing required configuration: ${env.missing.join(", ")}. ` +
        "See .env.example.",
    );
  }
  return env.env;
}

async function connect() {
  const env = requireEnv();
  const path = deploymentPath(env);
  const record = loadDeployment(path);
  if (record === null) {
    throw new Error(
      `No Settings instance (${path} missing). Launch one first: ` +
        "npx tsx src/cli.ts settings-init",
    );
  }
  return createPaymentIntentContractFromEnv({ env, deployment: record.settings });
}

async function settingsInit(applyDelay: number): Promise<void> {
  const env = requireEnv();
  const { wallet, provider } = await createWalletFromEnv(env);

  // On a local devnet, top the wallet up from the faucet so a fresh wallet has
  // funds + collateral. Amount is in ADA. No-op (and not needed) on Blockfrost.
  const address = await wallet.getChangeAddress();
  if (await topupOnDevnet(provider, address, "10000")) {
    console.log(`Funded ${address.slice(0, 20)}… from the devnet faucet.`);
  }

  const { built, deployment } = await launchSettings({
    provider,
    wallet,
    network: await resolveNetwork(env, provider),
    applyDelay,
  });
  await built.sign();
  await built.submit();
  const { txHash } = built;
  await waitForTx(provider, txHash, address);

  const { contract, settings } = await createPaymentIntentContractFromEnv({ env, deployment });
  const path = deploymentPath(env);
  saveDeployment(
    {
      network: env.network,
      settings: deployment,
      settingsRef: settings.ref,
      treasury: env.treasury ?? address,
      paymentIntent: { policyId: contract.policyId, scriptAddress: contract.scriptAddress },
      settingsTxHash: txHash,
    },
    path,
  );

  console.log("Settings launched with pause_protocol = false.");
  console.log(`  tx: ${txHash}`);
  console.log(`  payment_intent policy id: ${contract.policyId}`);
  console.log(`  payment_intent address:   ${contract.scriptAddress}`);
  console.log(`  saved to ${path}`);
}

async function setPaused(paused: boolean): Promise<void> {
  const { settings, provider, wallet } = await connect();
  const address = await wallet.getChangeAddress();

  // The settings validator rejects a proposal that doesn't change the value.
  const state = await settings.read();
  if (state.paused === paused && state.pending === null) {
    console.log(`Already pause_protocol = ${paused}; nothing to do.`);
    return;
  }

  let applyAfter: number;
  if (state.pending?.paused === paused) {
    applyAfter = state.pending.applyAfter;
    console.log(`pause_protocol = ${paused} is already proposed; applying it.`);
  } else {
    const proposal = await settings.proposePaused(paused);
    await proposal.built.sign();
    await proposal.built.submit();
    const proposeTx = proposal.built.txHash;
    console.log(`Proposed pause_protocol = ${paused}.`);
    console.log(`  tx: ${proposeTx}`);
    await waitForTx(provider, proposeTx, address);
    applyAfter = proposal.applyAfter;
  }

  console.log(`Waiting until ${new Date(applyAfter).toISOString()} to apply it…`);
  await waitUntil(provider, applyAfter);

  const apply = await settings.apply();
  await apply.sign();
  await apply.submit();
  const applyTx = apply.txHash;
  await waitForTx(provider, applyTx, address);
  console.log(`Applied: pause_protocol = ${paused}.`);
  console.log(`  tx: ${applyTx}`);
}

async function create(lovelace: string, minutes: string, fee: string): Promise<void> {
  const { contract, wallet, provider } = await connect();
  const address = await wallet.getChangeAddress();
  if (await topupOnDevnet(provider, address, "10000")) {
    console.log(`Funded ${address.slice(0, 20)}… from the devnet faucet.`);
  }

  // Operator demo: the CLI wallet is both the owner and the recipient.
  const { built, datum } = await contract.createIntent(wallet, {
    owner: { kind: "key", hash: deserializeAddress(address).pubKeyHash },
    recipient: address,
    asset: ADA,
    amount: BigInt(lovelace),
    fee: BigInt(fee),
    deadline: Date.now() + Number(minutes) * 60_000,
  });
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash, address);
  console.log(`Payment intent created: ${datum.intentId}`);
  console.log(`  tx: ${built.txHash}`);
  console.log(`  deadline: ${new Date(datum.deadline).toISOString()}`);
}

async function settle(intentId: string, action: "pay" | "cancel"): Promise<void> {
  const { contract, wallet, provider } = await connect();
  const intent = await contract.findIntent(intentId);
  if (intent === undefined) {
    throw new Error(`No open payment intent ${intentId} (already paid, cancelled, or unknown).`);
  }
  const built =
    action === "pay" ? await contract.payIntent(wallet, intent) : await contract.cancelIntent(wallet, intent);
  await built.sign();
  await built.submit();
  await waitForTx(provider, built.txHash, await wallet.getChangeAddress());
  console.log(`Payment intent ${action === "pay" ? "paid" : "cancelled"}.`);
  console.log(`  tx: ${built.txHash}`);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  switch (command) {
    case undefined:
    case "status":
      await printStatus();
      break;
    case "settings-init": {
      const delay = Number(args[0] ?? "0");
      if (!Number.isSafeInteger(delay) || delay < 0) {
        throw new Error("usage: settings-init [applyDelayMs]");
      }
      await settingsInit(delay);
      break;
    }
    case "pause":
      await setPaused(true);
      break;
    case "unpause":
      await setPaused(false);
      break;
    case "create":
      if (args.length < 2) {
        throw new Error("usage: create <lovelace> <minutes> [feeLovelace]");
      }
      await create(args[0]!, args[1]!, args[2] ?? "0");
      break;
    case "pay":
    case "cancel":
      if (args.length < 1) throw new Error(`usage: ${command} <intentId>`);
      await settle(args[0]!, command);
      break;
    default:
      throw new Error(
        `Unknown command "${command}". ` +
          "Use: status | settings-init | pause | unpause | create | pay | cancel",
      );
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
