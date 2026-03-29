"use client";

import { useState, useEffect, useCallback } from "react";
import { getTransactionHistory } from "@/lib/stellar";

const OP_LABELS = {
  payment: "Payment",
  create_account: "Create Account",
  path_payment_strict_send: "Path Payment",
  path_payment_strict_receive: "Path Payment",
  change_trust: "Change Trust",
  account_merge: "Account Merge",
  invoke_host_function: "Contract Call",
};

function OperationRow({ op, publicKey }) {
  const isIncoming =
    op.type === "payment" && op.to === publicKey;
  const isOutgoing =
    op.type === "payment" && op.from === publicKey;

  const amount =
    op.type === "payment"
      ? `${parseFloat(op.amount).toLocaleString(undefined, {
          minimumFractionDigits: 2,
          maximumFractionDigits: 7,
        })} ${op.asset_type === "native" ? "XLM" : op.asset_code}`
      : null;

  const counterparty =
    op.type === "payment"
      ? isIncoming
        ? op.from
        : op.to
      : null;

  const txHash = op.transaction_hash;
  const explorerUrl = `https://stellar.expert/explorer/testnet/tx/${txHash}`;
  const date = new Date(op.created_at);

  return (
    <div className="flex items-center justify-between py-3 border-b border-gray-700/50 last:border-none gap-4">
      {/* Left – icon + type */}
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-8 h-8 flex-shrink-0 rounded-full flex items-center justify-center text-sm ${
            isIncoming
              ? "bg-emerald-500/15 text-emerald-400"
              : isOutgoing
              ? "bg-red-500/15 text-red-400"
              : "bg-gray-700/50 text-gray-400"
          }`}
        >
          {isIncoming ? "↓" : isOutgoing ? "↑" : "○"}
        </div>
        <div className="min-w-0">
          <p className="text-white text-sm font-medium">
            {OP_LABELS[op.type] ?? op.type}
            {isIncoming && (
              <span className="ml-2 text-xs text-emerald-400">Received</span>
            )}
            {isOutgoing && (
              <span className="ml-2 text-xs text-red-400">Sent</span>
            )}
          </p>
          {counterparty && (
            <p className="text-gray-500 text-xs font-mono truncate">
              {isIncoming ? "From: " : "To: "}
              {counterparty.slice(0, 8)}…{counterparty.slice(-6)}
            </p>
          )}
        </div>
      </div>

      {/* Right – amount + date + link */}
      <div className="text-right flex-shrink-0">
        {amount && (
          <p
            className={`text-sm font-semibold ${
              isIncoming ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {isIncoming ? "+" : "-"}{amount}
          </p>
        )}
        <p className="text-gray-500 text-xs">
          {date.toLocaleDateString()} {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-400 hover:text-indigo-300 text-xs transition-colors"
        >
          View ↗
        </a>
      </div>
    </div>
  );
}

export default function TransactionHistory({ publicKey }) {
  const [ops, setOps] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchHistory = useCallback(async () => {
    if (!publicKey) return;
    setLoading(true);
    setError(null);
    try {
      const records = await getTransactionHistory(publicKey, 25);
      setOps(records);
    } catch (err) {
      setError(err.message || "Failed to load history.");
    } finally {
      setLoading(false);
    }
  }, [publicKey]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  if (!publicKey) return null;

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <span>📋</span> Transaction History
        </h2>
        <button
          onClick={fetchHistory}
          disabled={loading}
          className="text-gray-400 hover:text-white text-sm transition-colors disabled:opacity-50"
          title="Refresh"
        >
          <svg
            className={`w-4 h-4 ${loading ? "animate-spin" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg p-3">
          {error}
        </div>
      )}

      {loading && ops.length === 0 && (
        <div className="flex items-center gap-2 text-gray-400 text-sm py-4">
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Loading transactions...
        </div>
      )}

      {!loading && ops.length === 0 && !error && (
        <p className="text-gray-500 text-sm py-4 text-center">
          No transactions found.
        </p>
      )}

      {ops.length > 0 && (
        <div>
          {ops.map((op) => (
            <OperationRow key={op.id} op={op} publicKey={publicKey} />
          ))}
        </div>
      )}
    </div>
  );
}
