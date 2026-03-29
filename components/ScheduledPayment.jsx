"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  approveTokenSpend,
  schedulePayment,
  executeScheduledPayment,
  cancelScheduledPayment,
  getPaymentDetails,
  savePaymentId,
  getSavedPaymentIds,
  removePaymentId,
  getContractId,
} from "@/lib/contract";

// ─── Countdown Helper ──────────────────────────────────────────────────────────

function useCountdown(targetDate) {
  const [timeLeft, setTimeLeft] = useState(null);

  useEffect(() => {
    if (!targetDate) return;

    function tick() {
      const diff = targetDate.getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft(null);
        return;
      }
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1_000);
      setTimeLeft(
        h > 0 ? `${h}h ${m}m ${s}s` : m > 0 ? `${m}m ${s}s` : `${s}s`
      );
    }

    tick();
    const id = setInterval(tick, 1_000);
    return () => clearInterval(id);
  }, [targetDate]);

  return timeLeft;
}

// ─── Status Badge ──────────────────────────────────────────────────────────────

function StatusBadge({ payment }) {
  if (payment.cancelled)
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-500/20 text-gray-400 border border-gray-500/30">
        Cancelled
      </span>
    );
  if (payment.executed)
    return (
      <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
        Executed
      </span>
    );
  const ready = Date.now() >= payment.executeAtDate.getTime();
  return ready ? (
    <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
      Ready
    </span>
  ) : (
    <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
      Pending
    </span>
  );
}

// ─── Payment Row ───────────────────────────────────────────────────────────────

function PaymentRow({ id, publicKey, onRefresh }) {
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [autoTriggered, setAutoTriggered] = useState(false);
  const [error, setError] = useState(null);
  const autoTimerRef = useRef(null);

  const fetchPayment = useCallback(async () => {
    try {
      const p = await getPaymentDetails(id);
      setPayment(p);
    } catch {
      setPayment(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchPayment();
  }, [fetchPayment]);

  // Set a precise timer to auto-execute when execute_at arrives
  useEffect(() => {
    if (!payment || payment.executed || payment.cancelled || autoTriggered) return;

    const msUntil = payment.executeAtDate.getTime() - Date.now();
    if (msUntil <= 0) {
      triggerAutoExecute();
      return;
    }

    autoTimerRef.current = setTimeout(triggerAutoExecute, msUntil);
    return () => clearTimeout(autoTimerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payment?.executeAtDate?.getTime(), payment?.executed, payment?.cancelled]);

  async function triggerAutoExecute() {
    if (autoTriggered) return;
    setAutoTriggered(true);
    setActionLoading(true);
    setError(null);
    try {
      await executeScheduledPayment(publicKey, id);
      await fetchPayment();
      onRefresh();
    } catch (err) {
      setError(err.message);
      setAutoTriggered(false);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleExecute() {
    setActionLoading(true);
    setError(null);
    try {
      await executeScheduledPayment(publicKey, id);
      await fetchPayment();
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancel() {
    setActionLoading(true);
    setError(null);
    try {
      await cancelScheduledPayment(publicKey, id);
      await fetchPayment();
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  }

  const countdown = useCountdown(
    payment && !payment.executed && !payment.cancelled
      ? payment.executeAtDate
      : null
  );

  if (loading)
    return (
      <div className="py-3 border-b border-gray-700/50 text-gray-500 text-sm animate-pulse">
        Loading payment #{id}…
      </div>
    );

  if (!payment)
    return (
      <div className="py-3 border-b border-gray-700/50 text-gray-500 text-sm flex items-center gap-2">
        <span>Payment #{id} — not found on chain.</span>
        <button
          onClick={() => { removePaymentId(publicKey, id); onRefresh(); }}
          className="text-red-400 hover:text-red-300 text-xs"
        >
          Remove
        </button>
      </div>
    );

  const isReady =
    !payment.executed &&
    !payment.cancelled &&
    Date.now() >= payment.executeAtDate.getTime();

  return (
    <div className={`py-3 border-b border-gray-700/50 last:border-none ${actionLoading ? "opacity-75" : ""}`}>
      {actionLoading && (
        <div className="mb-2 flex items-center gap-2 text-xs text-yellow-400 bg-yellow-500/10 border border-yellow-500/20 rounded-lg px-3 py-2">
          <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Executing payment… Please confirm in Freighter.
        </div>
      )}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-gray-400 text-xs">#{id}</span>
            <StatusBadge payment={payment} />
          </div>
          <p className="text-white text-sm font-semibold">{payment.amountXlm} XLM</p>
          <p className="text-gray-400 text-xs font-mono truncate">
            → {payment.recipient.slice(0, 8)}…{payment.recipient.slice(-6)}
          </p>
          <p className="text-gray-500 text-xs mt-0.5">
            {payment.executed
              ? "✅ Executed"
              : payment.cancelled
              ? "❌ Cancelled"
              : countdown
              ? `⏳ Executes in ${countdown}`
              : "🟡 Ready to execute"}
          </p>
          <p className="text-gray-600 text-xs">{payment.executeAtDate.toLocaleString()}</p>
        </div>

        {!payment.executed && !payment.cancelled && !actionLoading && (
          <div className="flex gap-2 flex-shrink-0">
            {isReady && (
              <button
                onClick={handleExecute}
                className="px-3 py-1.5 text-xs bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 rounded-lg transition-all"
              >
                Execute
              </button>
            )}
            {!isReady && (
              <button
                onClick={handleCancel}
                className="px-3 py-1.5 text-xs bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-lg transition-all"
              >
                Cancel
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="mt-2 text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
          {error}
          {isReady && (
            <button onClick={handleExecute} className="ml-2 underline hover:no-underline">
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function ScheduledPayment({ publicKey }) {
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [execDate, setExecDate] = useState("");
  const [execTime, setExecTime] = useState("");
  const [step, setStep] = useState("idle");
  const [txHashes, setTxHashes] = useState({ approve: null, schedule: null });
  const [paymentIds, setPaymentIds] = useState([]);
  const [formError, setFormError] = useState(null);
  const [refreshCount, setRefreshCount] = useState(0);

  const contractId = getContractId();

  useEffect(() => {
    if (publicKey) setPaymentIds(getSavedPaymentIds(publicKey));
  }, [publicKey, refreshCount]);

  function handleRefresh() {
    setRefreshCount((c) => c + 1);
    if (publicKey) setPaymentIds(getSavedPaymentIds(publicKey));
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const minTimeStr = new Date(Date.now() + 5 * 60 * 1000).toTimeString().slice(0, 5);

  function getExecuteAtDate() {
    if (!execDate || !execTime) return null;
    return new Date(`${execDate}T${execTime}:00`);
  }

  const executeAt = getExecuteAtDate();
  const executeAtValid = executeAt && executeAt.getTime() > Date.now() + 4 * 60 * 1000;

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError(null);

    if (!destination || !amount || !executeAtValid) {
      setFormError("Please pick a date and time at least 5 minutes in the future.");
      return;
    }

    try {
      setStep("approving");
      const approveResult = await approveTokenSpend(publicKey, amount);
      setTxHashes((h) => ({ ...h, approve: approveResult.hash }));

      setStep("scheduling");
      const { hash, paymentId } = await schedulePayment(
        publicKey,
        destination.trim(),
        amount.trim(),
        executeAt
      );
      setTxHashes((h) => ({ ...h, schedule: hash }));
      savePaymentId(publicKey, paymentId);
      setPaymentIds(getSavedPaymentIds(publicKey));

      setStep("done");
      setDestination("");
      setAmount("");
      setExecDate("");
      setExecTime("");
    } catch (err) {
      setFormError(err.message || "Failed to schedule payment.");
      setStep("idle");
    }
  }

  function resetForm() {
    setStep("idle");
    setTxHashes({ approve: null, schedule: null });
    setFormError(null);
  }

  if (!publicKey) return null;

  return (
    <div className="bg-gray-800/50 backdrop-blur-sm border border-gray-700 rounded-2xl p-6 space-y-6">
      <h2 className="text-lg font-semibold text-white flex items-center gap-2">
        <span>⏰</span> Schedule Payment
      </h2>

      {!contractId && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-sm rounded-lg p-3">
          Contract not deployed yet. Set{" "}
          <code className="font-mono text-xs bg-yellow-500/10 px-1 py-0.5 rounded">
            NEXT_PUBLIC_CONTRACT_ID
          </code>{" "}
          in{" "}
          <code className="font-mono text-xs bg-yellow-500/10 px-1 py-0.5 rounded">
            .env.local
          </code>{" "}
          after deploying the Rust contract.
        </div>
      )}

      {/* Form */}
      {step === "idle" && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">
              Destination Address
            </label>
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="G..."
              required
              className="w-full bg-gray-900/50 border border-gray-600 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-white placeholder-gray-500 text-sm font-mono outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">
              Amount (XLM)
            </label>
            <input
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

          <div>
            <label className="block text-sm font-medium text-gray-400 mb-1.5">
              Execute At
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={execDate}
                onChange={(e) => setExecDate(e.target.value)}
                required
                min={todayStr}
                className="w-full bg-gray-900/50 border border-gray-600 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-white text-sm outline-none transition-all [color-scheme:dark]"
              />
              <input
                type="time"
                value={execTime}
                onChange={(e) => setExecTime(e.target.value)}
                required
                min={execDate === todayStr ? minTimeStr : undefined}
                className="w-full bg-gray-900/50 border border-gray-600 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-xl px-4 py-3 text-white text-sm outline-none transition-all [color-scheme:dark]"
              />
            </div>
            {executeAt && !executeAtValid && (
              <p className="text-yellow-400 text-xs mt-1">
                Time must be at least 5 minutes in the future.
              </p>
            )}
            {executeAt && executeAtValid && (
              <p className="text-gray-500 text-xs mt-1">
                📅 {executeAt.toLocaleString()}
              </p>
            )}
          </div>

          {formError && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-400 text-sm rounded-lg p-3">
              {formError}
            </div>
          )}

          <div className="bg-gray-900/40 rounded-xl p-3 text-xs text-gray-500 space-y-0.5">
            <p>
              This will require{" "}
              <strong className="text-gray-400">2 signatures</strong>:
            </p>
            <p>① Approve the contract to spend your XLM</p>
            <p>② Register the scheduled payment on-chain</p>
            <p className="text-indigo-400 mt-1">
              ⚡ The app will auto-execute the payment when the time arrives (page must be open).
            </p>
          </div>

          <button
            type="submit"
            disabled={!contractId || !destination || !amount || !executeAtValid}
            className="w-full py-3 px-4 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl font-medium transition-all duration-200 shadow-lg shadow-indigo-500/25"
          >
            Approve &amp; Schedule
          </button>
        </form>
      )}

      {/* Progress */}
      {(step === "approving" || step === "scheduling") && (
        <div className="space-y-4">
          <div
            className={`flex items-center gap-3 p-3 rounded-xl border ${
              step === "approving"
                ? "border-indigo-500/40 bg-indigo-500/10"
                : "border-emerald-500/30 bg-emerald-500/5"
            }`}
          >
            {step === "approving" ? (
              <svg className="animate-spin h-4 w-4 text-indigo-400" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <span className="text-emerald-400">✓</span>
            )}
            <div>
              <p className={`text-sm font-medium ${step === "approving" ? "text-indigo-400" : "text-emerald-400"}`}>
                Step 1: Approve token spend
              </p>
              {txHashes.approve && (
                <a
                  href={`https://stellar.expert/explorer/testnet/tx/${txHashes.approve}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gray-500 text-xs hover:text-gray-400"
                >
                  {txHashes.approve.slice(0, 12)}… ↗
                </a>
              )}
            </div>
          </div>

          <div
            className={`flex items-center gap-3 p-3 rounded-xl border ${
              step === "scheduling"
                ? "border-indigo-500/40 bg-indigo-500/10"
                : "border-gray-700/50 bg-gray-700/10 opacity-50"
            }`}
          >
            {step === "scheduling" ? (
              <svg className="animate-spin h-4 w-4 text-indigo-400" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              <span className="text-gray-600">2</span>
            )}
            <p className="text-sm font-medium text-indigo-400">
              Step 2: Register scheduled payment
            </p>
          </div>
        </div>
      )}

      {/* Success */}
      {step === "done" && (
        <div className="space-y-3">
          <div className="bg-emerald-500/5 border border-emerald-500/30 rounded-xl p-4 space-y-2">
            <p className="text-emerald-400 font-medium">✅ Scheduled successfully!</p>
            {txHashes.approve && (
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${txHashes.approve}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-indigo-400 hover:text-indigo-300 text-xs"
              >
                Approve tx: {txHashes.approve.slice(0, 16)}… ↗
              </a>
            )}
            {txHashes.schedule && (
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${txHashes.schedule}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-indigo-400 hover:text-indigo-300 text-xs"
              >
                Schedule tx: {txHashes.schedule.slice(0, 16)}… ↗
              </a>
            )}
          </div>
          <button
            onClick={resetForm}
            className="w-full py-2.5 px-4 bg-gray-700/50 hover:bg-gray-700 border border-gray-600 text-gray-300 rounded-xl text-sm font-medium transition-all"
          >
            Schedule Another
          </button>
        </div>
      )}

      {/* Payment List */}
      {paymentIds.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-300">
              My Scheduled Payments ({paymentIds.length})
            </h3>
            <button
              onClick={handleRefresh}
              className="text-gray-500 hover:text-gray-400 text-xs transition-colors"
            >
              Refresh
            </button>
          </div>
          <div>
            {paymentIds.map((id) => (
              <PaymentRow
                key={`${id}-${refreshCount}`}
                id={id}
                publicKey={publicKey}
                onRefresh={handleRefresh}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
