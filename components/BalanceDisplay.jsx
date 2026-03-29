"use client";

import { useState, useEffect, useCallback } from "react";
import { getBalance } from "@/lib/stellar";

export default function BalanceDisplay({ publicKey }) {
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchBalance = useCallback(async () => {
    if (!publicKey) return;
    setLoading(true);
    setError(null);

    try {
      const bal = await getBalance(publicKey);
      setBalance(bal);
    } catch (err) {
      setError(err.message || "Failed to fetch balance.");
      setBalance(null);
    } finally {
      setLoading(false);
    }
  }, [publicKey]);

  useEffect(() => {
    fetchBalance();
  }, [fetchBalance]);

  if (!publicKey) return null;

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <span>💰</span> XLM Balance
        </h2>
        <button
          onClick={fetchBalance}
          disabled={loading}
          className="text-gray-400 hover:text-white text-sm transition-colors disabled:opacity-50"
          title="Refresh balance"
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

      {loading && !balance && (
        <div className="flex items-center gap-2 text-gray-400">
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          Loading balance...
        </div>
      )}

      {balance !== null && (
        <div className="bg-gray-900/50 rounded-xl p-4">
          <p className="text-gray-400 text-xs mb-1">Testnet Balance</p>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-white">
              {parseFloat(balance).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 7,
              })}
            </span>
            <span className="text-indigo-400 font-medium">XLM</span>
          </div>
        </div>
      )}
    </div>
  );
}
