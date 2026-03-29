# 🌟 StellarPay

A modern Stellar payment dApp built on Testnet. Connect your Freighter wallet, check your XLM balance, send instant payments, schedule future payments via a Soroban smart contract, and track your full transaction history — all in one clean interface.

---

## 📌 Project Description

StellarPay demonstrates the core fundamentals of Stellar blockchain development, from basic wallet integration to on-chain programmable payments using Soroban smart contracts.

| Feature | Description |
|---|---|
| 🔗 **Wallet Connection** | Connect & disconnect your Freighter wallet |
| 💰 **Balance Display** | View your real-time XLM balance on Stellar Testnet |
| 💸 **Send XLM** | Send XLM to any Stellar address with instant feedback |
| ⏰ **Scheduled Payments** | Schedule future payments on-chain via Soroban contract |
| 📋 **Transaction History** | Full operation history pulled from Stellar Horizon |

---

## 🛠️ Tech Stack

| Technology | Version | Purpose |
|---|---|---|
| [Next.js](https://nextjs.org/) | 14.2 | React framework |
| [Tailwind CSS](https://tailwindcss.com/) | 3.4 | Styling |
| [Stellar SDK](https://github.com/stellar/js-stellar-sdk) | 14.6.1 | Blockchain & Soroban RPC interaction |
| [Freighter API](https://www.freighter.app/) | 2.0.0 | Browser wallet integration |
| [Soroban](https://soroban.stellar.org/) | soroban-sdk 21.7 | Smart contract platform (Rust) |
| Stellar Testnet | — | Test environment |

---

## 📄 Smart Contract

The scheduled payment logic lives in a Rust Soroban contract deployed on **Stellar Testnet**.

| Field | Value |
|---|---|
| **Contract ID** | `CBXNT4ZVJZWHBVI6IIKGJUDDVRXXZRXEQYVAMA2C3UGX3ZQ6VP3U77CR` |
| **Network** | Stellar Testnet |
| **Explorer** | [View on Stellar Expert ↗](https://stellar.expert/explorer/testnet/contract/CBXNT4ZVJZWHBVI6IIKGJUDDVRXXZRXEQYVAMA2C3UGX3ZQ6VP3U77CR) |

### Contract Functions

| Function | Description |
|---|---|
| `schedule(sender, recipient, token, amount, execute_at)` | Register a future payment on-chain → returns `payment_id` |
| `execute(payment_id)` | Execute a payment once its `execute_at` timestamp has passed |
| `cancel(payment_id)` | Cancel a pending payment (sender only) |
| `get_payment(id)` | View payment details by ID |
| `payment_count()` | Total number of payments registered |

> **Auto-execution:** The frontend sets a precise `setTimeout` for each scheduled payment. When the countdown reaches zero the app automatically prompts Freighter to sign the `execute` call — no manual action required (page must be open).

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- [Rust + Cargo](https://rustup.rs/) (only needed to rebuild the contract)
- [Freighter Wallet](https://www.freighter.app/) browser extension
- Freighter set to **Testnet** network

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/YOUR_USERNAME/stellarpay.git
cd stellarpay

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
```

Edit `.env.local`:

```env
NEXT_PUBLIC_CONTRACT_ID=CBXNT4ZVJZWHBVI6IIKGJUDDVRXXZRXEQYVAMA2C3UGX3ZQ6VP3U77CR
```

```bash
# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 🔧 Freighter Wallet Setup

1. Install the [Freighter extension](https://www.freighter.app/) for Chrome / Firefox / Brave
2. Create or import a wallet
3. Switch the network to **Testnet**: Freighter → Settings → Network → **Testnet**
4. Fund your testnet address with Friendbot:

```
https://friendbot.stellar.org/?addr=YOUR_PUBLIC_KEY
```

---

## 🏗️ Rebuilding & Deploying the Contract (optional)

The contract is already deployed. Run this only if you modify `contracts/payment/src/lib.rs`.

```bash
# Requires: soroban-cli and wasm-opt
chmod +x scripts/deploy.sh
./scripts/deploy.sh
```

The script builds the WASM, optimises it, deploys it to Testnet, and writes the new `NEXT_PUBLIC_CONTRACT_ID` to `.env.local`.

---

## 📁 Project Structure

```
stellarpay/
├── app/
│   ├── layout.js                  # Root layout
│   ├── page.js                    # 3-tab main page (Send / Schedule / History)
│   └── globals.css                # Global styles + [color-scheme:dark]
├── components/
│   ├── WalletConnect.jsx          # Connect/disconnect Freighter wallet
│   ├── BalanceDisplay.jsx         # Live XLM balance
│   ├── SendPayment.jsx            # Instant XLM transfer form
│   ├── ScheduledPayment.jsx       # Schedule & manage on-chain payments
│   ├── TransactionHistory.jsx     # Horizon operation history
│   └── TransactionResult.jsx      # TX hash feedback
├── contracts/
│   └── payment/
│       └── src/
│           ├── lib.rs             # Soroban smart contract
│           └── test.rs            # Contract unit tests
├── lib/
│   ├── stellar.js                 # Horizon helpers (balance, send, history)
│   └── contract.js                # Soroban RPC helpers (schedule, execute, cancel)
├── scripts/
│   └── deploy.sh                  # Build + deploy contract to Testnet
├── .env.example                   # Environment variable template
└── README.md
```

---

## ✨ Features

- ✅ Connect / Disconnect Freighter wallet (Freighter API v2)
- ✅ Live XLM balance from Stellar Testnet
- ✅ Instant XLM payments (Horizon)
- ✅ Schedule future payments via Soroban smart contract
- ✅ Auto-execution — app executes the payment automatically when the time arrives
- ✅ Live countdown timer for each scheduled payment
- ✅ Cancel pending payments on-chain
- ✅ Full transaction history from Stellar Horizon
- ✅ Stellar Expert links for every transaction
- ✅ Responsive dark UI with Tailwind CSS

---

## 🌐 Testnet Resources

| Resource | Link |
|---|---|
| Contract Explorer | [stellar.expert ↗](https://stellar.expert/explorer/testnet/contract/CBXNT4ZVJZWHBVI6IIKGJUDDVRXXZRXEQYVAMA2C3UGX3ZQ6VP3U77CR) |
| Horizon API | `https://horizon-testnet.stellar.org` |
| Soroban RPC | `https://soroban-testnet.stellar.org` |
| Friendbot (faucet) | `https://friendbot.stellar.org` |

---

## 📄 License

MIT License — feel free to use and modify.

---

## 🙏 Acknowledgements

- [Stellar Development Foundation](https://stellar.org/)
- [Freighter Wallet](https://www.freighter.app/)
- [Stellar Expert](https://stellar.expert/) — transaction & contract explorer
