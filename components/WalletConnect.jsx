"use client";

import { useState, useEffect } from "react";

export default function WalletConnect({ onConnect, onDisconnect }) {
  const [publicKey, setPublicKey] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    checkConnection();
  }, []);

  async function checkConnection() {
    try {
      const freighter = await import("@stellar/freighter-api");
      
      // Try to destructure functions properly
      const isConnected = freighter.isConnected || freighter.default?.isConnected;
      const getPublicKey = freighter.getPublicKey || freighter.default?.getPublicKey;

      if (!isConnected || typeof isConnected !== "function") {
        return;
      }

      const connected = await isConnected();
      if (connected && getPublicKey && typeof getPublicKey === "function") {
        const address = await getPublicKey();
        if (address) {
          setPublicKey(address);
          onConnect?.(address);
        }
      }
    } catch (err) {
      // Freighter not installed or not available
      console.debug("Freighter check:", err.message);
    }
  }

  async function connectWallet() {
    setIsConnecting(true);
    setError(null);

    try {
      const freighter = await import("@stellar/freighter-api");

      // Try to destructure functions properly
      const isConnected = freighter.isConnected || freighter.default?.isConnected;
      const requestAccess = freighter.requestAccess || freighter.default?.requestAccess;
      const getPublicKey = freighter.getPublicKey || freighter.default?.getPublicKey;

      if (!isConnected || typeof isConnected !== "function") {
        throw new Error(
          "Freighter wallet is not installed. Please install it from freighter.app"
        );
      }

      const connected = await isConnected();
      if (!connected) {
        throw new Error(
          "Freighter wallet is not connected. Please install it from freighter.app"
        );
      }

      if (requestAccess && typeof requestAccess === "function") {
        await requestAccess();
      }

      if (!getPublicKey || typeof getPublicKey !== "function") {
        throw new Error("Could not access Freighter wallet API.");
      }

      const address = await getPublicKey();

      if (address) {
        setPublicKey(address);
        onConnect?.(address);
      } else {
        throw new Error("Could not retrieve wallet address.");
      }
    } catch (err) {
      setError(err.message || "Failed to connect wallet.");
    } finally {
      setIsConnecting(false);
    }
  }

  function disconnectWallet() {
    setPublicKey(null);
    onDisconnect?.();
  }

  function truncateKey(key) {
    return `${key.slice(0, 6)}...${key.slice(-6)}`;
  }

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl p-6">
      <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <span>🔗</span> Wallet Connection
      </h2>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg p-3 mb-4">
          {error}
        </div>
      )}

      {publicKey ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            <span className="text-green-400 text-sm font-medium">
              Connected
            </span>
          </div>
          <div className="bg-gray-900/50 rounded-lg p-3">
            <p className="text-gray-400 text-xs mb-1">Public Key</p>
            <p className="text-white font-mono text-sm">
              {truncateKey(publicKey)}
            </p>
          </div>
          <button
            onClick={disconnectWallet}
            className="w-full py-2.5 px-4 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-xl text-sm font-medium transition-all duration-200"
          >
            Disconnect Wallet
          </button>
        </div>
      ) : (
        <button
          onClick={connectWallet}
          disabled={isConnecting}
          className="w-full py-3 px-4 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-all duration-200 shadow-lg shadow-indigo-500/25"
        >
          {isConnecting ? (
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
              Connecting...
            </span>
          ) : (
            "Connect Freighter Wallet"
          )}
        </button>
      )}
    </div>
  );
}
