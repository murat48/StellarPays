"use client";

import { useState, useCallback } from "react";
import WalletConnect from "@/components/WalletConnect";
import BalanceDisplay from "@/components/BalanceDisplay";
import SendPayment from "@/components/SendPayment";
import TransactionResult from "@/components/TransactionResult";
import TransactionHistory from "@/components/TransactionHistory";
import ScheduledPayment from "@/components/ScheduledPayment";

const TABS = [
  { id: "send", label: "💸 Send Now" },
  { id: "schedule", label: "⏰ Schedule" },
  { id: "history", label: "📋 History" },
];

export default function Home() {
  const [publicKey, setPublicKey] = useState(null);
  const [txResult, setTxResult] = useState(null);
  const [activeTab, setActiveTab] = useState("send");

  const handleConnect = useCallback((key) => {
    setPublicKey(key);
    setTxResult(null);
  }, []);

  const handleDisconnect = useCallback(() => {
    setPublicKey(null);
    setTxResult(null);
  }, []);

  const handleTransactionResult = useCallback((result) => {
    setTxResult(result);
  }, []);

  return (
    <main className="min-h-screen py-12 px-4">
      <div className="max-w-lg mx-auto space-y-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white mb-2">🌟 StellarPay</h1>
          <p className="text-gray-400 text-sm">
            Connect your Freighter wallet, check your balance, and send XLM on
            Stellar Testnet.
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-xs font-medium px-3 py-1 rounded-full">
            <div className="w-1.5 h-1.5 bg-yellow-400 rounded-full" />
            Testnet
          </div>
        </div>

        {/* Wallet + Balance */}
        <WalletConnect onConnect={handleConnect} onDisconnect={handleDisconnect} />
        <BalanceDisplay publicKey={publicKey} />

        {/* Tabs (only visible when connected) */}
        {publicKey && (
          <>
            <div className="flex gap-1 bg-gray-800/50 border border-gray-700 rounded-xl p-1">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all duration-150 ${
                    activeTab === tab.id
                      ? "bg-indigo-600 text-white shadow"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Panels */}
            {activeTab === "send" && (
              <>
                <SendPayment
                  publicKey={publicKey}
                  onTransactionResult={handleTransactionResult}
                />
                <TransactionResult result={txResult} />
              </>
            )}

            {activeTab === "schedule" && (
              <ScheduledPayment publicKey={publicKey} />
            )}

            {activeTab === "history" && (
              <TransactionHistory publicKey={publicKey} />
            )}
          </>
        )}

        {/* Footer */}
        <div className="text-center pt-4">
          <p className="text-gray-600 text-xs">
            Built with Next.js, Tailwind CSS, Stellar SDK & Soroban
          </p>
        </div>
      </div>
    </main>
  );
}
