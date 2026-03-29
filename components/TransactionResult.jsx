"use client";

export default function TransactionResult({ result }) {
  if (!result) return null;

  const isSuccess = result.success;
  const explorerUrl = result.hash
    ? `https://stellar.expert/explorer/testnet/tx/${result.hash}`
    : null;

  return (
    <div
      className={`backdrop-blur-sm border rounded-2xl p-6 ${
        isSuccess
          ? "bg-emerald-500/5 border-emerald-500/30"
          : "bg-red-500/5 border-red-500/30"
      }`}
    >
      <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <span>{isSuccess ? "✅" : "❌"}</span> Transaction Result
      </h2>

      <div className="space-y-3">
        {/* Status */}
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              isSuccess ? "bg-emerald-400" : "bg-red-400"
            }`}
          />
          <span
            className={`text-sm font-medium ${
              isSuccess ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {isSuccess ? "Success" : "Failed"}
          </span>
        </div>

        {/* Message */}
        <div className="bg-gray-900/50 rounded-lg p-3">
          <p className="text-gray-400 text-xs mb-1">Message</p>
          <p className="text-white text-sm">{result.message}</p>
        </div>

        {/* Transaction Hash */}
        {result.hash && (
          <div className="bg-gray-900/50 rounded-lg p-3">
            <p className="text-gray-400 text-xs mb-1">Transaction Hash</p>
            <p className="text-white font-mono text-xs break-all">
              {result.hash}
            </p>
          </div>
        )}

        {/* Explorer Link */}
        {explorerUrl && (
          <a
            href={explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
          >
            View on Stellar Expert
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        )}
      </div>
    </div>
  );
}
