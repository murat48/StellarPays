"use client";

import { useState } from "react";
import { sendPayment } from "@/lib/stellar";

export default function SendPayment({ publicKey, onTransactionResult }) {
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!publicKey || !destination || !amount) return;

    setSending(true);
    setError(null);

    try {
      const result = await sendPayment(publicKey, destination.trim(), amount.trim());
      onTransactionResult?.({
        success: true,
        hash: result.hash,
        message: "Transaction submitted successfully!",
      });
      setDestination("");
      setAmount("");
    } catch (err) {
      const errorMessage = err.message || "Transaction failed.";
      setError(errorMessage);
      onTransactionResult?.({
        success: false,
        hash: null,
        message: errorMessage,
      });
    } finally {
      setSending(false);
    }
  }

  if (!publicKey) return null;

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <span>💸</span> Send XLM
      </h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="destination"
            className="block text-sm font-medium text-gray-400 mb-1.5"
          >
            Destination Address
          </label>
          <input
            id="destination"
            type="text"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="G..."
            required
            className="w-full bg-gray-900/50 border border-gray-600 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-white placeholder-gray-500 text-sm font-mono outline-none transition-all"
          />
        </div>

        <div>
          <label
            htmlFor="amount"
            className="block text-sm font-medium text-gray-400 mb-1.5"
          >
            Amount (XLM)
          </label>
          <input
            id="amount"
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            required
            min="0.0000001"
            step="any"
            className="w-full bg-gray-900/50 border border-gray-600 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-white placeholder-gray-500 text-sm outline-none transition-all"
          />
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg p-3">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={sending || !destination || !amount}
          className="w-full py-3 px-4 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-all duration-200 shadow-lg shadow-emerald-500/25"
        >
          {sending ? (
            <span className="flex items-center justify-center gap-2">
              <svg
                className="animate-spin h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
              >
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
              Sending...
            </span>
          ) : (
            "Send Payment"
          )}
        </button>
      </form>
    </div>
  );
}
