#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, token, Address, Env};

// ─── Data Structures ──────────────────────────────────────────────────────────

#[contracttype]
#[derive(Clone)]
pub struct ScheduledPayment {
    pub sender: Address,
    pub recipient: Address,
    pub amount: i128,       // in stroops (1 XLM = 10_000_000 stroops)
    pub token: Address,
    pub execute_at: u64,    // Unix timestamp (seconds)
    pub executed: bool,
    pub cancelled: bool,
}

#[contracttype]
pub enum DataKey {
    Payment(u32),
    Count,
}

// ─── Contract ─────────────────────────────────────────────────────────────────

#[contract]
pub struct PaymentContract;

#[contractimpl]
impl PaymentContract {
    // ── Schedule ─────────────────────────────────────────────────────────────

    /// Register a future payment.
    ///
    /// Prerequisites (done by the frontend before calling this):
    ///   `token.approve(sender, contract_id, amount, expiry_ledger)`
    ///
    /// Returns the new payment ID.
    pub fn schedule(
        env: Env,
        sender: Address,
        recipient: Address,
        token: Address,
        amount: i128,
        execute_at: u64,
    ) -> u32 {
        sender.require_auth();

        if amount <= 0 {
            panic!("amount must be positive");
        }
        if execute_at <= env.ledger().timestamp() {
            panic!("execute_at must be in the future");
        }

        let count: u32 = env
            .storage()
            .instance()
            .get(&DataKey::Count)
            .unwrap_or(0);

        let id = count;

        let payment = ScheduledPayment {
            sender,
            recipient,
            amount,
            token,
            execute_at,
            executed: false,
            cancelled: false,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Payment(id), &payment);

        env.storage()
            .instance()
            .set(&DataKey::Count, &(count + 1));

        // Extend storage TTL: ~30 days for persistent, ~1 day for instance
        env.storage()
            .instance()
            .extend_ttl(17_280, 17_280);
        env.storage()
            .persistent()
            .extend_ttl(&DataKey::Payment(id), 17_280, 17_280 * 30);

        env.events()
            .publish((symbol_short!("schedule"), id), id);

        id
    }

    // ── Execute ───────────────────────────────────────────────────────────────

    /// Execute a scheduled payment.
    ///
    /// Can be called by anyone once `execute_at` has passed.
    /// Uses the pre-approved allowance to transfer tokens.
    pub fn execute(env: Env, payment_id: u32) {
        let mut payment: ScheduledPayment = env
            .storage()
            .persistent()
            .get(&DataKey::Payment(payment_id))
            .expect("payment not found");

        if payment.executed {
            panic!("already executed");
        }
        if payment.cancelled {
            panic!("payment was cancelled");
        }
        if env.ledger().timestamp() < payment.execute_at {
            panic!("not yet time to execute");
        }

        // Transfer via pre-approved allowance: contract is the spender
        token::Client::new(&env, &payment.token).transfer_from(
            &env.current_contract_address(),
            &payment.sender,
            &payment.recipient,
            &payment.amount,
        );

        payment.executed = true;
        env.storage()
            .persistent()
            .set(&DataKey::Payment(payment_id), &payment);

        env.events()
            .publish((symbol_short!("execute"), payment_id), payment_id);
    }

    // ── Cancel ────────────────────────────────────────────────────────────────

    /// Cancel a scheduled payment. Only the original sender can cancel.
    pub fn cancel(env: Env, payment_id: u32) {
        let mut payment: ScheduledPayment = env
            .storage()
            .persistent()
            .get(&DataKey::Payment(payment_id))
            .expect("payment not found");

        payment.sender.require_auth();

        if payment.executed {
            panic!("already executed");
        }
        if payment.cancelled {
            panic!("already cancelled");
        }

        payment.cancelled = true;
        env.storage()
            .persistent()
            .set(&DataKey::Payment(payment_id), &payment);

        env.events()
            .publish((symbol_short!("cancel"), payment_id), payment_id);
    }

    // ── Views ─────────────────────────────────────────────────────────────────

    /// Get a scheduled payment by ID. Returns None if not found.
    pub fn get_payment(env: Env, payment_id: u32) -> Option<ScheduledPayment> {
        env.storage()
            .persistent()
            .get(&DataKey::Payment(payment_id))
    }

    /// Total number of scheduled payments ever created (including executed/cancelled).
    pub fn payment_count(env: Env) -> u32 {
        env.storage()
            .instance()
            .get(&DataKey::Count)
            .unwrap_or(0)
    }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[cfg(test)]
mod test;
