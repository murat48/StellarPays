import * as StellarSdk from "@stellar/stellar-sdk";

const HORIZON_URL = "https://horizon-testnet.stellar.org";
const NETWORK_PASSPHRASE = StellarSdk.Networks.TESTNET;
const server = new StellarSdk.Horizon.Server(HORIZON_URL);

/**
 * Fetches the XLM balance for a given Stellar public key.
 */
export async function getBalance(publicKey) {
  try {
    const account = await server.loadAccount(publicKey);
    const nativeBalance = account.balances.find(
      (b) => b.asset_type === "native"
    );
    return nativeBalance ? nativeBalance.balance : "0";
  } catch (error) {
    if (error?.response?.status === 404) {
      throw new Error("Account not found. Please fund it using Friendbot.");
    }
    throw error;
  }
}

/**
 * Builds, signs (via Freighter), and submits a payment transaction.
 */
export async function sendPayment(senderPublicKey, destinationAddress, amount) {
  // Validate destination address
  if (!StellarSdk.StrKey.isValidEd25519PublicKey(destinationAddress)) {
    throw new Error("Invalid destination address.");
  }

  // Validate amount
  const parsedAmount = parseFloat(amount);
  if (isNaN(parsedAmount) || parsedAmount <= 0) {
    throw new Error("Amount must be a positive number.");
  }

  const account = await server.loadAccount(senderPublicKey);

  const transaction = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination: destinationAddress,
        asset: StellarSdk.Asset.native(),
        amount: parsedAmount.toFixed(7),
      })
    )
    .setTimeout(30)
    .build();

  // Sign with Freighter
  const freighterModule = await import("@stellar/freighter-api");
  const signTransaction = freighterModule.signTransaction || freighterModule.default?.signTransaction;
  
  if (!signTransaction || typeof signTransaction !== "function") {
    throw new Error("Freighter wallet is not available. Please install the Freighter extension.");
  }
  
  const signedXDR = await signTransaction(transaction.toXDR(), {
    networkPassphrase: NETWORK_PASSPHRASE,
  });

  const signedTransaction = StellarSdk.TransactionBuilder.fromXDR(
    signedXDR,
    NETWORK_PASSPHRASE
  );

  const result = await server.submitTransaction(signedTransaction);
  return result;
}

/**
 * Funds a testnet account using Friendbot.
 */
export async function fundWithFriendbot(publicKey) {
  const response = await fetch(
    `https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`
  );
  if (!response.ok) {
    throw new Error("Failed to fund account with Friendbot.");
  }
  return await response.json();
}

/**
 * Fetches the most recent operations for an account from Horizon.
 * Returns an array of operation records (payments, path payments, etc.).
 */
export async function getTransactionHistory(publicKey, limit = 25) {
  const url = new URL(
    `/accounts/${encodeURIComponent(publicKey)}/operations`,
    HORIZON_URL
  );
  url.searchParams.set("order", "desc");
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("include_failed", "false");

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error("Failed to fetch transaction history.");
  }
  const data = await response.json();
  return data._embedded?.records ?? [];
}
