#!/usr/bin/env bash
# =============================================================================
# StellarPay — Build & Deploy Soroban Payment Contract to Testnet
# =============================================================================
# Prerequisites:
#   1. Rust + wasm32 target:
#        rustup target add wasm32-unknown-unknown
#   2. Stellar CLI:
#        cargo install --locked stellar-cli --features opt
#   3. A funded testnet identity (run once):
#        stellar keys generate deployer --network testnet
#        stellar keys fund deployer --network testnet
#
# Usage:
#   chmod +x scripts/deploy.sh
#   ./scripts/deploy.sh
# =============================================================================

set -euo pipefail

# ── Config ────────────────────────────────────────────────────────────────────
IDENTITY="deployer"
NETWORK="testnet"
WASM_PATH="target/wasm32-unknown-unknown/release/stellar_payment_contract.wasm"
OPT_WASM_PATH="target/wasm32-unknown-unknown/release/stellar_payment_contract.optimized.wasm"
ENV_FILE=".env.local"

echo ""
echo "╔══════════════════════════════════════════╗"
echo "║  StellarPay — Contract Deployment         ║"
echo "╚══════════════════════════════════════════╝"
echo ""

# ── Step 1: Build ─────────────────────────────────────────────────────────────
echo "▶ Building WASM (release)..."
cargo build \
  --manifest-path contracts/payment/Cargo.toml \
  --target wasm32-unknown-unknown \
  --release

echo "✓ Build complete: $WASM_PATH"
echo ""

# ── Step 2: Optimize ─────────────────────────────────────────────────────────
echo "▶ Optimizing WASM..."
stellar contract optimize --wasm "$WASM_PATH"
echo "✓ Optimized: $OPT_WASM_PATH"
echo ""

# ── Step 3: Deploy ────────────────────────────────────────────────────────────
echo "▶ Deploying to $NETWORK with identity '$IDENTITY'..."
CONTRACT_ID=$(stellar contract deploy \
  --wasm "$OPT_WASM_PATH" \
  --source-account "$IDENTITY" \
  --network "$NETWORK")

echo ""
echo "✅ Contract deployed!"
echo "   Contract ID: $CONTRACT_ID"
echo ""

# ── Step 4: Save to .env.local ────────────────────────────────────────────────
if grep -q "NEXT_PUBLIC_CONTRACT_ID" "$ENV_FILE" 2>/dev/null; then
  # Update existing entry
  sed -i "s|^NEXT_PUBLIC_CONTRACT_ID=.*|NEXT_PUBLIC_CONTRACT_ID=$CONTRACT_ID|" "$ENV_FILE"
  echo "✓ Updated $ENV_FILE"
else
  echo "NEXT_PUBLIC_CONTRACT_ID=$CONTRACT_ID" >> "$ENV_FILE"
  echo "✓ Appended to $ENV_FILE"
fi

echo ""
echo "Restart the Next.js dev server to pick up the new env variable:"
echo "  npm run dev"
echo ""
