extern crate std;

use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{Client as TokenClient, StellarAssetClient},
    Address, Env,
};

use crate::{PaymentContract, PaymentContractClient};

// ─── Helpers ──────────────────────────────────────────────────────────────────

fn create_token<'a>(env: &Env, admin: &Address) -> (Address, TokenClient<'a>, StellarAssetClient<'a>) {
    let asset = env.register_stellar_asset_contract_v2(admin.clone());
    let addr = asset.address();
    (
        addr.clone(),
        TokenClient::new(env, &addr),
        StellarAssetClient::new(env, &addr),
    )
}

fn setup() -> (Env, Address, PaymentContractClient<'static>) {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(PaymentContract, ());
    let client = PaymentContractClient::new(&env, &contract_id);

    (env, contract_id, client)
}

// ─── Tests ────────────────────────────────────────────────────────────────────

#[test]
fn test_schedule_and_execute() {
    let (env, contract_id, client) = setup();
    let admin = Address::generate(&env);
    let sender = Address::generate(&env);
    let recipient = Address::generate(&env);

    let (token_id, token_client, sac) = create_token(&env, &admin);

    // Fund sender
    sac.mint(&sender, &10_000_000_000i128); // 1000 XLM

    // Approve contract to spend 100 XLM
    token_client.approve(&sender, &contract_id, &1_000_000_000i128, &10_000u32);

    // Set current time to 500
    env.ledger().with_mut(|l| l.timestamp = 500);

    // Schedule payment to execute at timestamp 1000
    let id = client.schedule(
        &sender,
        &recipient,
        &token_id,
        &1_000_000_000i128,
        &1_000u64,
    );

    assert_eq!(id, 0);
    assert_eq!(client.payment_count(), 1);

    let payment = client.get_payment(&id).unwrap();
    assert!(!payment.executed);
    assert!(!payment.cancelled);

    // Advance time past execution time
    env.ledger().with_mut(|l| l.timestamp = 1_001);

    // Execute
    client.execute(&id);

    // Recipient should have received tokens
    assert_eq!(token_client.balance(&recipient), 1_000_000_000i128);

    let payment = client.get_payment(&id).unwrap();
    assert!(payment.executed);
}

#[test]
fn test_cancel() {
    let (env, contract_id, client) = setup();
    let admin = Address::generate(&env);
    let sender = Address::generate(&env);
    let recipient = Address::generate(&env);

    let (token_id, token_client, sac) = create_token(&env, &admin);
    sac.mint(&sender, &1_000_000_000i128);
    token_client.approve(&sender, &contract_id, &500_000_000i128, &10_000u32);

    env.ledger().with_mut(|l| l.timestamp = 100);

    let id = client.schedule(
        &sender,
        &recipient,
        &token_id,
        &500_000_000i128,
        &1_000u64,
    );

    client.cancel(&id);

    let payment = client.get_payment(&id).unwrap();
    assert!(payment.cancelled);
}

#[test]
#[should_panic(expected = "payment was cancelled")]
fn test_execute_cancelled_fails() {
    let (env, contract_id, client) = setup();
    let admin = Address::generate(&env);
    let sender = Address::generate(&env);
    let recipient = Address::generate(&env);

    let (token_id, token_client, sac) = create_token(&env, &admin);
    sac.mint(&sender, &1_000_000_000i128);
    token_client.approve(&sender, &contract_id, &500_000_000i128, &10_000u32);

    env.ledger().with_mut(|l| l.timestamp = 100);

    let id = client.schedule(
        &sender,
        &recipient,
        &token_id,
        &500_000_000i128,
        &500u64,
    );

    // Advance past execute_at
    env.ledger().with_mut(|l| l.timestamp = 1_000);

    client.cancel(&id);

    // Execute should panic because it's cancelled
    client.execute(&id);
}

#[test]
#[should_panic(expected = "not yet time to execute")]
fn test_execute_too_early_fails() {
    let (env, contract_id, client) = setup();
    let admin = Address::generate(&env);
    let sender = Address::generate(&env);
    let recipient = Address::generate(&env);

    let (token_id, token_client, sac) = create_token(&env, &admin);
    sac.mint(&sender, &1_000_000_000i128);
    token_client.approve(&sender, &contract_id, &500_000_000i128, &10_000u32);

    env.ledger().with_mut(|l| l.timestamp = 100);

    let id = client.schedule(
        &sender,
        &recipient,
        &token_id,
        &500_000_000i128,
        &1_000u64,
    );

    // Try to execute before execute_at (still at t=100)
    client.execute(&id);
}
