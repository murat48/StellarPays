import * as StellarSdk from "@stellar/stellar-sdk";

const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;
const RPC_URL = "https://soroban-testnet.stellar.org";

// ─── Config ───────────────────────────────────────────────────────────────────

export function getContractId() {
  return process.env.NEXT_PUBLIC_CONTRACT_ID || "";
}

export function getNativeTokenId() {
  return StellarSdk.Asset.native().contractId(NETWORK_PASSPHRASE);
}

function getRpcServer() {
  return new StellarSdk.rpc.Server(RPC_URL);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function buildSignAndSubmit(publicKey, operation) {
  const rpcServer = getRpcServer();
  const account = await rpcServer.getAccount(publicKey);

  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: String(parseInt(StellarSdk.BASE_FEE) * 10),
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(operation)
    .setTimeout(30)
    .build();

  // prepareTransaction simulates + assembles footprint in one call (v14 API)
  let preparedTx;
  try {
    preparedTx = await rpcServer.prepareTransaction(tx);
  } catch (err) {
    throw new Error(`Simulation failed: ${err.message}`);
  }

  // Sign with Freighter
  const freighterModule = await import("@stellar/freighter-api");
  const signTransaction =
    freighterModule.signTransaction || freighterModule.default?.signTransaction;

  if (!signTransaction || typeof signTransaction !== "function") {
    throw new Error(
      "Freighter wallet is not available. Please install the Freighter extension."
    );
  }

  const signedXDR = await signTransaction(preparedTx.toXDR(), {
    networkPassphrase: NETWORK_PASSPHRASE,
  });

  const signedTx = StellarSdk.TransactionBuilder.fromXDR(
    signedXDR,
    NETWORK_PASSPHRASE
  );

  const sendResult = await rpcServer.sendTransaction(signedTx);
  if (sendResult.status === "ERROR") {
    throw new Error(
      `Submit error: ${sendResult.errorResult?.toString() || "Unknown error"}`
    );
  }

  // Use built-in polling (v14)
  const txResult = await rpcServer.pollTransaction(sendResult.hash, {
    attempts: 40,
    sleepStrategy: StellarSdk.rpc.BasicSleepStrategy,
  });

  if (txResult.status === StellarSdk.rpc.Api.GetTransactionStatus.FAILED) {
    throw new Error("Transaction failed on chain.");
  }

  return { hash: sendResult.hash, result: txResult };
}

/**
 * Call a view (read-only) function on the contract without signing.
 */
async function callView(functionName, ...args) {
  const contractId = getContractId();
  if (!contractId) throw new Error("Contract not deployed yet. Set NEXT_PUBLIC_CONTRACT_ID.");

  const rpcServer = getRpcServer();
  const contract = new StellarSdk.Contract(contractId);
  const op = contract.call(functionName, ...args);

  // Use a random keypair as dummy — SDK v14 validates the account format
  const dummy = StellarSdk.Keypair.random();
  const dummyAccount = new StellarSdk.Account(dummy.publicKey(), "0");

  const tx = new StellarSdk.TransactionBuilder(dummyAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(op)
    .setTimeout(30)
    .build();

  const simResult = await rpcServer.simulateTransaction(tx);
  if (StellarSdk.rpc.Api.isSimulationError(simResult)) {
    throw new Error(`View call failed: ${simResult.error}`);
  }

  return StellarSdk.scValToNative(simResult.result.retval);
}

// ─── Token Approval ───────────────────────────────────────────────────────────

/**
 * Step 1 of scheduling: approve the payment contract to spend tokens on behalf
 * of the sender.
 */
export async function approveTokenSpend(publicKey, amountXlm) {
  const contractId = getContractId();
  if (!contractId) throw new Error("Contract not deployed yet.");

  const rpcServer = getRpcServer();
  const nativeTokenId = getNativeTokenId();
  const tokenContract = new StellarSdk.Contract(nativeTokenId);

  const latestLedger = await rpcServer.getLatestLedger();
  // ~6 months at 5 sec/ledger
  const expirationLedger = latestLedger.sequence + 200_000;

  const amountStroops = BigInt(Math.round(parseFloat(amountXlm) * 10_000_000));

  const op = tokenContract.call(
    "approve",
    new StellarSdk.Address(publicKey).toScVal(),
    new StellarSdk.Address(contractId).toScVal(),
    StellarSdk.nativeToScVal(amountStroops, { type: "i128" }),
    StellarSdk.nativeToScVal(expirationLedger, { type: "u32" })
  );

  return await buildSignAndSubmit(publicKey, op);
}

// ─── Schedule Payment ─────────────────────────────────────────────────────────

/**
 * Step 2 of scheduling: register the scheduled payment in the contract.
 * Returns { hash, paymentId }.
 */
export async function schedulePayment(
  publicKey,
  recipientAddress,
  amountXlm,
  executeAtDate
) {
  const contractId = getContractId();
  if (!contractId) throw new Error("Contract not deployed yet.");

  const nativeTokenId = getNativeTokenId();
  const contract = new StellarSdk.Contract(contractId);

  const amountStroops = BigInt(Math.round(parseFloat(amountXlm) * 10_000_000));
  const executeAtTs = BigInt(
    Math.floor(new Date(executeAtDate).getTime() / 1000)
  );

  const op = contract.call(
    "schedule",
    new StellarSdk.Address(publicKey).toScVal(),
    new StellarSdk.Address(recipientAddress).toScVal(),
    new StellarSdk.Address(nativeTokenId).toScVal(),
    StellarSdk.nativeToScVal(amountStroops, { type: "i128" }),
    StellarSdk.nativeToScVal(executeAtTs, { type: "u64" })
  );

  const { hash, result } = await buildSignAndSubmit(publicKey, op);
  // returnValue is xdr.ScVal (may be undefined if parsing failed)
  const paymentId = result.returnValue
    ? Number(StellarSdk.scValToNative(result.returnValue))
    : 0;

  return { hash, paymentId };
}

// ─── Execute Scheduled Payment ────────────────────────────────────────────────

/**
 * Execute a scheduled payment. Can be called by anyone after execute_at.
 */
export async function executeScheduledPayment(publicKey, paymentId) {
  const contractId = getContractId();
  if (!contractId) throw new Error("Contract not deployed yet.");

  const contract = new StellarSdk.Contract(contractId);
  const op = contract.call(
    "execute",
    StellarSdk.nativeToScVal(paymentId, { type: "u32" })
  );

  return await buildSignAndSubmit(publicKey, op);
}

// ─── Cancel Scheduled Payment ─────────────────────────────────────────────────

/**
 * Cancel a scheduled payment. Only the sender can cancel.
 */
export async function cancelScheduledPayment(publicKey, paymentId) {
  const contractId = getContractId();
  if (!contractId) throw new Error("Contract not deployed yet.");

  const contract = new StellarSdk.Contract(contractId);
  const op = contract.call(
    "cancel",
    StellarSdk.nativeToScVal(paymentId, { type: "u32" })
  );

  return await buildSignAndSubmit(publicKey, op);
}

// ─── View Functions ───────────────────────────────────────────────────────────

/**
 * Get details of a scheduled payment by ID.
 * Returns null if not found.
 */
export async function getPaymentDetails(paymentId) {
  try {
    const result = await callView(
      "get_payment",
      StellarSdk.nativeToScVal(paymentId, { type: "u32" })
    );
    if (!result) return null;

    return {
      ...result,
      // Convert BigInt amounts for display
      amountXlm: (Number(result.amount) / 10_000_000).toFixed(7),
      executeAtDate: new Date(Number(result.execute_at) * 1000),
    };
  } catch {
    return null;
  }
}

export async function getPaymentCount() {
  return await callView("payment_count");
}

// ─── localStorage helpers ─────────────────────────────────────────────────────

const storageKey = (pk) => `stellarpay_${pk}_scheduled`;

export function savePaymentId(publicKey, paymentId) {
  if (typeof window === "undefined") return;
  const ids = getSavedPaymentIds(publicKey);
  if (!ids.includes(paymentId)) {
    localStorage.setItem(storageKey(publicKey), JSON.stringify([...ids, paymentId]));
  }
}

export function getSavedPaymentIds(publicKey) {
  if (typeof window === "undefined") return [];
  return JSON.parse(localStorage.getItem(storageKey(publicKey)) || "[]");
}

export function removePaymentId(publicKey, paymentId) {
  if (typeof window === "undefined") return;
  const ids = getSavedPaymentIds(publicKey).filter((id) => id !== paymentId);
  localStorage.setItem(storageKey(publicKey), JSON.stringify(ids));
}
